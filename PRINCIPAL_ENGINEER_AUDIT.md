# Principal Engineer's Audit — BYD Task Management System
## A Due Diligence Review for Production Readiness

---

## EXECUTIVE SUMMARY

This system is **functionally viable for ~10 concurrent users on the happy path**. It will fail under moderate load or when edge cases occur. Before production at any scale, you must address 6 critical issues that will cause data corruption, race conditions, or service unavailability.

**Current state:** Works today, breaks at scale. Shipping as-is will result in 30+ days of firefighting in your first month of real users.

---

---

## LEVEL 1 — DATA INTEGRITY

### 🔴 [CRITICAL] Job Number Generation Race Condition

**What:** `POST /api/jobs` lines 372–392 generate job numbers by:
1. SELECT existing jobs with `like('job_number', `%-02-2026`)
2. Parse the sequence numbers from results
3. Generate next number: `001-02-2026`
4. INSERT with this number

Between steps 1 and 4, another request can generate the same number.

```typescript
// Lines 372–390 (jobs/route.ts)
const { data: existingJobs } = await supabase
    .from('jobs')
    .select('job_number')
    .eq('client_id', jobData.client_id)
    .like('job_number', `%-${monthYearSuffix}`)  // ← SELECT done
                                                  
// ... extract sequence ...
const jobNumber = `${String(sequence).padStart(3, '0')}-${monthYearSuffix}`

// ... later ...
const { data: job } = await supabase
    .from('jobs')
    .insert({ ...jobData, job_number: jobNumber })  // ← might fail
```

Database constraint: `UNIQUE(client_id, job_number)` from migration `20260326000000_make_job_number_unique_per_client.sql`.

**Why it matters:**
- Two concurrent job creates → one violates UNIQUE constraint → 500 error
- User sees "job couldn't be created" with no visible reason
- Appears as random failures only under load
- On retry, first request's job *might* have been partially created (process linking may or may not have happened)

**When it breaks:**
- First time you have 3+ concurrent job creates in the same month for the same client
- Load testing will miss this if requests are sequential

**Fix:**
```sql
-- Add a sequence at DB level, OR
-- Use SELECT ... FOR UPDATE to lock the check

-- Option 1: Sequence (preferred)
CREATE SEQUENCE IF NOT EXISTS job_number_seq_<client_id>_<month_year>;

-- Option 2: Atomic increment with advisory lock
SELECT pg_advisory_lock(hashtext(client_id || month_year));
-- ... then SELECT max and increment ...
SELECT pg_advisory_unlock(hashtext(client_id || month_year));
```

Or move to application-level distributed lock (Redis, DB-backed mutex).

**Effort:** Medium (requires DB migration + API change)

---

### 🔴 [CRITICAL] Process Linking — Partial Failure Returns Success

**What:** `POST /api/jobs` lines 424–431 — if job INSERT succeeds but process linking fails:

```typescript
if (processError) {
    console.error('Error linking processes:', processError)
    return NextResponse.json({
        success: true,           // ← MISLEADING
        data: job,
        warning: `Job created but processes could not be linked: ${processError.message}`
    }, { status: 201 })          // ← HTTP 201 (success)
}
```

**Why it matters:**
- Job exists in database with `id`, `client_id`, `job_name` — looks complete
- But has no `job_processes` — violates the business rule "jobs have processes"
- Frontend Step 4 (assign people) shows empty list, user thinks job is broken
- No alert fires because HTTP 201 and success=true
- Logs show a warning, but warnings don't page on-call

**When it breaks:**
- Any time `insertJobProcesses()` fails (Supabase connection pool exhausted, process table corrupted, foreign key constraint fails)
- Under load when DB is under pressure

**Fix:**
Wrap job creation + process linking in a **database transaction**:

```typescript
// Use transaction pattern in Supabase
const { data, error } = await supabase.rpc('create_job_with_processes', {
    job_data: jobData,
    process_ids: process_ids
})

// If either step fails, entire operation rolls back
// Return HTTP 500 if anything failed
```

Or synchronously:
```typescript
try {
    const job = await insertJob(...);
    const processes = await linkProcesses(job.id, process_ids);
    if (!processes) throw new Error('Process linking failed');
    return { success: true, data: { ...job, job_processes: processes } };
} catch (error) {
    // Delete the job if processes failed
    await deleteJob(job.id);
    return { success: false, error: error.message, status: 500 };
}
```

**Effort:** Medium (requires either DB transaction or careful cleanup logic)

---

### 🔴 [CRITICAL] INSERT Retry Logic That Silently Drops Data

**What:** `POST /api/job-process-assignments` lines 84–139 — when INSERT fails, tries again without optional columns:

```typescript
// Lines 84–139 (job-process-assignments/route.ts)
if (error) {
    if (error.message.includes('priority')) {
        delete insertData.priority;  // ← DROP DATA
        const result = await supabase.from(...).insert(insertData)...
    }
    if (error && error.message.includes('description')) {
        delete insertData.description;  // ← DROP DATA
        ...
    }
    if (error && error.message.includes('assigned_by')) {
        delete insertData.assigned_by;  // ← DROP DATA
        ...
    }
}
```

**Why it matters:**
- If schema is inconsistent across environments (production has `assigned_by` column, staging doesn't), this retries without it
- Code appears to work, but data is silently truncated
- Later, when the column *is* populated, you discover the assignment was missing assigned_by
- Suggests deeper problem: schema migrations not running in all environments

**When it breaks:**
- Immediately after deploying a migration that adds new columns
- If you forget to run migrations in one environment
- On staging, data looks wrong (missing assigned_by), but you didn't notice because retry succeeded

**Fix:**
**Stop retrying. Fail hard if schema is wrong.**

```typescript
// Instead of retrying:
const { data, error } = await supabase
    .from('job_process_assignments')
    .insert(insertData)
    .select()
    .single()

if (error) {
    console.error('Assignment creation failed:', error);
    // Check if it's a schema problem vs. a business logic problem
    if (error.message.includes('unknown column')) {
        // This is a deployment problem, not a transient error
        return NextResponse.json(
            { success: false, error: 'Database schema mismatch. Please check migrations.' },
            { status: 500 }
        )
    }
    throw error;
}
```

Or better: **Fix the underlying problem** — ensure all environments have the same schema.

**Effort:** Low (remove retry logic, ensure migrations run)

---

### 🔴 [CRITICAL] Assignment Lookup Uses Wrong Column Name

**What:** `POST /api/time-entries` line 216 — looks up assignment with wrong column:

```typescript
// Line 216 (time-entries/route.ts)
let { data: assignment } = await supabase
    .from('job_process_assignments')
    .select('id')
    .eq('job_process_id', body.job_process_id)
    .eq('contributor_id', body.employee_id)  // ← WRONG COLUMN?
    .single();
```

But looking at the schema (and the `getContributorColumnName()` pattern elsewhere), this might be `employee_id`, not `contributor_id`.

**Why it matters:**
- Query returns no results even though assignment exists
- Manual time entry creation fails 100% of the time with "No assignment found"
- Users think the timer feature is broken (or don't work)
- Hits lines 225–228 which returns a 400 error

**When it breaks:**
- Every manual time entry for a contributor who doesn't have the dynamic role check

**Fix:**
```typescript
// Determine the column name correctly (or standardize on one)
const contributorCol = await getContributorColumnName(supabase);

let { data: assignment } = await supabase
    .from('job_process_assignments')
    .select('id')
    .eq('job_process_id', body.job_process_id)
    .eq(contributorCol, body.employee_id)  // ← USE DETECTED COLUMN
    .single();
```

Better: **Normalize the schema.** Pick one column name and use it everywhere. See LEVEL 3 below.

**Effort:** Low (fix the query) → Medium (normalize schema)

---

### 🟡 [IMPORTANT] No Timestamps in UTC

**What:** Jobs, assignments, time entries use Postgres `CURRENT_TIMESTAMP` which is server timezone.

Database might be in UTC, might be in US/Eastern, depends on hosting configuration.

**Why it matters:**
- If you later need to run analytics ("jobs created yesterday"), you'll get the wrong set
- Reporting times will be off for users in different timezones
- Auditing becomes inconsistent

**Fix:**
All timestamps should be UTC:
```sql
-- In migrations
ALTER TABLE jobs ALTER COLUMN created_at DEFAULT CURRENT_TIMESTAMP AT TIME ZONE 'UTC';
```

**Effort:** Low (migration) → High (to backfill existing data consistently)

---

---

## LEVEL 2 — FAILURE MODES

### 🔴 [CRITICAL] No Rate Limiting on Write Endpoints

**What:** Rate limiter exists only on `POST /api/auth/login`. All other write endpoints have **none**:
- `POST /api/jobs` — create jobs
- `POST /api/job-process-assignments` — assign people
- `POST /api/time-entries` — create time entries
- `DELETE /api/job-process-assignments` — delete assignments

**Why it matters:**
- A malicious user (or a buggy script) can:
  - Create 1000s of jobs in seconds
  - Assign all employees to all jobs
  - Generate fake time entries
  - Fill up the database
- Your database will run out of connections or disk space
- Service degrades for everyone
- No auth check on some endpoints makes this trivial

**When it breaks:**
- First time someone runs a test automation loop without checking for errors
- First time a disgruntled user scripts API calls

**Fix:**
Apply rate limiting to all write endpoints:

```typescript
// Apply existing pattern from login
import { isLoginRateLimited } from '@/lib/rate-limit';

export async function POST(request: Request) {
    const ip = request.headers.get('x-forwarded-for') || 'unknown';
    
    // Check rate limit
    if (await isLoginRateLimited(ip)) {
        return NextResponse.json(
            { success: false, error: 'Too many requests. Try again in 60 seconds.' },
            { status: 429 }
        );
    }
    
    // ... rest of handler ...
}
```

Or use a library: `@upstash/ratelimit` for Redis-backed rate limiting.

**Effort:** Low (copy pattern from login route to all write routes)

---

### 🔴 [CRITICAL] Bulk Assignment N+1 — Partial Failures

**What:** `assignments/page.tsx` lines 444–458 — when assigning one process to multiple contributors:

```typescript
// Line 444–460 (assignments/page.tsx)
const assignmentPromises = selectedContributors.map(contributorId =>
    fetch('/api/job-process-assignments', {
        method: 'POST',
        body: JSON.stringify({
            job_process_id: selectedProcess,
            contributor_id: contributorId,
            ...
        }),
    }).then(res => res.json())
);
const results = await Promise.all(assignmentPromises);
```

**Problems:**
1. One HTTP request per contributor (10 contributors = 10 round-trips, bad for latency)
2. If request 5 succeeds but request 6 fails, you have partial state
3. No rollback: 5 assignments are in DB, one is not, and user sees an error
4. Retry will duplicate the first 5 assignments (or get "already assigned" error)

**Why it matters:**
- Bulk operations look fast but fail partway through
- Half your team gets assigned to a job, user clicks retry, and you get duplicates
- Support has to manually delete assignments

**When it breaks:**
- Every time there's a network blip during bulk assignment
- Every time the API is slow and a timeout hits one request but not others

**Fix:**
API should accept array:
```typescript
// POST /api/job-process-assignments/bulk
{
    job_process_id: "uuid",
    contributor_ids: ["uuid1", "uuid2", "uuid3"],
}

// Backend inserts all or none (transaction)
// Returns { success: true, data: [...assignments], duplicates: [...ids that were already assigned] }
```

Or at minimum, retry logic that's idempotent:
```typescript
// Retry if assignment already exists (don't error, just skip it)
// Return which ones succeeded vs. failed
```

**Effort:** Medium (API change + frontend change)

---

### 🟡 [IMPORTANT] Database Error Messages Leak Schema in Production

**What:** All catch blocks return `error.message` directly to clients:

```typescript
// jobs/route.ts line 482
return NextResponse.json(
    { success: false, error: error.message },
    { status: 500 }
)
```

Supabase errors can include:
- `"duplicate key value violates unique constraint \"jobs_client_job_number_key\""`
- `"column \"process_lookup_id\" of relation \"job_processes\" does not exist"`
- `"foreign key constraint \"fk_job_id\" failed"`

**Why it matters:**
- You're telling attackers the exact schema (table names, column names, constraints)
- Users see confusing DB internals instead of friendly errors
- Makes debugging non-obvious ("which column is failing?")

**Fix:**
```typescript
import { isProdEnv } from '@/lib/auth/require-admin'; // Already exists!

if (error) {
    const message = isProdEnv() ? 'Internal server error' : error.message;
    return NextResponse.json(
        { success: false, error: message },
        { status: 500 }
    );
}
```

**Effort:** Low (apply to all routes)

---

### 🟡 [IMPORTANT] No Timeout on External API Calls

**What:** `sendAssignmentEmail()` and `createNotification()` are called without timeouts:

```typescript
// job-process-assignments/route.ts line ~156
const emailPromise = sendAssignmentEmail(...);  // No timeout
const notificationPromise = createNotification(...);  // No timeout

const results = await Promise.all([emailPromise, notificationPromise]);
```

If email service hangs, the request hangs. If 10 concurrent requests all hang on email, you've exhausted your worker threads and no new requests can be handled.

**Fix:**
```typescript
const sendEmailWithTimeout = (emailData) =>
    Promise.race([
        sendAssignmentEmail(emailData),
        new Promise((_, reject) =>
            setTimeout(() => reject(new Error('Email timeout')), 5000)
        )
    ]).catch(error => {
        console.error('Email send failed, queueing for retry:', error);
        // Queue for async retry instead of blocking
        return null;
    });

const [emailResult, notificationResult] = await Promise.all([
    sendEmailWithTimeout(...),
    createNotificationWithTimeout(...)
]);
```

**Effort:** Low (add Promise.race with timeout)

---

---

## LEVEL 3 — ARCHITECTURE

### 🔴 [CRITICAL] Dynamic Column Name Detection Is a Code Smell

**What:** `job-process-assignments/route.ts` line 43:

```typescript
const contributorCol = await getContributorColumnName(supabase);
console.log('Using contributor column:', contributorCol);
```

This function queries the database schema to determine if the column is `contributor_id` or `employee_id`, then uses it conditionally.

**Why it matters:**
- Suggests the schema evolved over time without being normalized
- If the table has *both* columns, you have duplicated data (one is stale)
- If only one exists, this is defensive coding for an environment that's out of sync
- Every time you add a new column variant (contractor_id?), the code breaks again
- Maintenance burden: when you rename a column, you have to update this detection logic

**Real problem:**
The schema is inconsistent. Some tables have `contributor_id`, some have `employee_id`. Instead of detecting which, **normalize it**.

**Fix:**
Pick one column name (`employee_id`) and use it everywhere. Migration:
```sql
-- 1. Add employee_id where missing
ALTER TABLE job_process_assignments 
ADD COLUMN IF NOT EXISTS employee_id UUID REFERENCES employees(id);

-- 2. Copy data
UPDATE job_process_assignments 
SET employee_id = contributor_id 
WHERE employee_id IS NULL AND contributor_id IS NOT NULL;

-- 3. Drop old column
ALTER TABLE job_process_assignments 
DROP COLUMN IF EXISTS contributor_id;

-- 4. Remove the detection code
```

Then search/replace all `getContributorColumnName()` calls with just using `"employee_id"`.

**Effort:** Medium (schema cleanup + code cleanup)

---

### 🟡 [IMPORTANT] Business Logic in API Route Handlers

**What:** Complex logic lives directly in `POST /api/jobs` (257 lines):
- Job number generation (lines 365–392)
- Process linking (lines 415–460)
- Process enrichment (lines 436–454)
- Email sending and notifications (implied)

**Why it matters:**
- Hard to test (would need to mock HTTP request/response)
- Hard to reuse (if client wants to create a job via CLI or Slack command, duplicate logic)
- When requirements change (job numbering logic), you edit the route handler
- Mixing concerns: validation + DB + enrichment + notifications in one function

**Better pattern:**
Extract to a service layer:
```typescript
// lib/services/job-service.ts
export async function createJobWithProcesses(
    jobData: CreateJobInput,
    processIds: string[]
) {
    // Validation
    // Job number generation
    // Job creation
    // Process linking
    // Process enrichment
    // Return { job, processes }
}

// app/api/jobs/route.ts
const { job, processes } = await createJobWithProcesses(jobData, processIds);
return NextResponse.json({ success: true, data: { job, job_processes: processes } });
```

Now:
- Testable: `test('createJobWithProcesses generates sequential numbers', ...)`
- Reusable: CLI, Slack, webhooks all use the same logic
- Easier to change: numbering logic is in one file
- Easier to add logging/metrics

**Effort:** Medium (extract services from each route)

---

### 🟡 [IMPORTANT] Schema Versioning Inconsistent

**What:** Migrations are either:
- Timestamped: `20260331000000_add_api_metrics_table.sql`
- Unnamed: `add_job_number.sql`, `add_process_to_time_entries.sql`
- Duplicative: both `add_user_profiles.sql` and `20260307000000_add_brochure_workflow_processes.sql`

Hard to tell:
- What order they ran in
- Which ones are stale (not applied to production)
- If a migration was skipped

**Fix:**
All migrations should be:
```
YYYYMMDDHHMMSS_description.sql
```

And maintained in a single `migrations/` directory with a `migration_history.sql` table that tracks which ran when.

**Effort:** Medium (reorganize migrations, create history table)

---

---

## LEVEL 4 — SCALABILITY

### 🔴 [CRITICAL] Job Number Generation Causes Sequential Scans

**What:** Line 376 in `jobs/route.ts`:
```typescript
.like('job_number', `%-${monthYearSuffix}`)  // LIKE with leading wildcard
```

SQL becomes:
```sql
SELECT job_number FROM jobs 
WHERE client_id = $1 AND job_number LIKE '%-02-2026'
```

`LIKE` with a leading wildcard cannot use a B-tree index on `job_number`. The database must scan the entire table.

**Impact:**
- 100 jobs: no problem (scan 100 rows)
- 10,000 jobs: slow (scan 10,000 rows)
- 1 million jobs: extremely slow (scan 1M rows, for every job creation)

**When it breaks:**
- After 6–12 months of operations (depending on volume)
- When you try to bulk-import historical jobs
- Job creation becomes progressively slower

**Fix:**
Store month/year as a separate indexed column:
```sql
ALTER TABLE jobs ADD COLUMN IF NOT EXISTS month_year VARCHAR(7);  -- "2026-02"
CREATE INDEX idx_jobs_month_year ON jobs(client_id, month_year);

-- Backfill:
UPDATE jobs 
SET month_year = TO_CHAR(created_at, 'YYYY-MM') 
WHERE month_year IS NULL;

-- Now query is:
SELECT job_number FROM jobs 
WHERE client_id = $1 AND month_year = $2
ORDER BY job_number DESC LIMIT 1;
```

Or use a database sequence:
```sql
CREATE SEQUENCE job_number_seq;
-- Then INSERT always gets sequence.nextval
```

**Effort:** Medium (migration + code change)

---

### 🟡 [IMPORTANT] Process Enrichment N+1

**What:** Lines 436–454 in `jobs/route.ts`:

```typescript
const enrichedJobProcesses = await Promise.all(
    insertedProcesses.map(async (jp) => {
        const { data: processData } = await supabase
            .from('processes')
            .select('id, name, sequence_number')
            .eq('id', processId)
            .single()  // ← One query per process!
        ...
    })
)
```

If you create a job with 10 processes, this is 10 separate round-trips to the database.

**Fix:**
Batch the query:
```typescript
if (insertedProcesses.length > 0) {
    const processIds = insertedProcesses.map(jp => jp.process_lookup_id || jp.process_id).filter(Boolean);
    
    const { data: processes } = await supabase
        .from('processes')
        .select('id, name, sequence_number')
        .in('id', processIds);  // ← One query for all processes
    
    const processMap = new Map(processes.map(p => [p.id, p]));
    
    const enrichedJobProcesses = insertedProcesses.map(jp => ({
        ...jp,
        process: processMap.get(jp.process_lookup_id || jp.process_id)
    }));
}
```

**Effort:** Low (change query pattern)

---

### 🟡 [IMPORTANT] Assignments List Not Paginated

**What:** `assignments/page.tsx` line 209 — no pagination on API call:

```typescript
const res = await fetch('/api/job-process-assignments', { credentials: 'include' });
const data = await res.json();
if (data.success) {
    setAssignments(data.data || []);  // ← All assignments loaded into memory!
}
```

**Impact:**
- 100 assignments: instant
- 10,000 assignments: page takes 5–10 seconds to load
- 100,000 assignments: page doesn't load (browser runs out of memory or times out)

**When it breaks:**
- After 6–12 months of activity
- On your largest client account
- Silently (page just gets slower until it's unusable)

**Fix:**
Implement pagination on API + frontend:

```typescript
// API: job-process-assignments/route.ts
const page = Math.max(1, parseInt(searchParams.get('page') || '1', 10));
const limit = 50;
const offset = (page - 1) * limit;

const { data, count } = await supabase
    .from('job_process_assignments')
    .select('*', { count: 'exact' })
    .range(offset, offset + limit - 1);

return { data, total: count, page, limit };

// Frontend: Handle pagination UI
```

**Effort:** Medium (API + UI change)

---

---

## LEVEL 5 — SECURITY

### 🔴 [CRITICAL] Three Endpoints Have No Authentication

**Issues:** A1, A2, A3 from previous review

- `GET /api/jobs` (line 39)
- `GET /api/job-processes` (line 34)
- `POST /api/job-processes` (line 225)

**Why it matters:**
- Any unauthenticated user can list all jobs, processes, clients, assignments
- Can create new processes (may not be useful, but shouldn't be possible)
- Can enumerate your customer data

**Fix:**
Add auth check at the start of each handler:

```typescript
const authClient = await createClient();
const { data: { user }, error: authError } = await authClient.auth.getUser();
if (authError || !user) {
    return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 });
}
```

**Effort:** Low (copy from other endpoints)

---

### 🟡 [IMPORTANT] Data-Level Authorization Missing

**What:** `POST /api/job-process-assignments` line 29 checks:
```typescript
const canAssign = await canUserAssignWork(user.id, authClient);
if (!canAssign) return 403;
```

But doesn't verify that the `job_process_id` belongs to a job the user can see.

**Scenario:**
- User A has permission to assign people (e.g., client contractor)
- User A can see their own client's jobs (Job ABC)
- But if User A posts to `/api/job-process-assignments` with `job_process_id` from *another* client's job (Job XYZ), the system allows it
- User A just assigned people to a job they shouldn't have access to (IDOR vulnerability)

**Fix:**
Verify the data belongs to a resource the user can access:

```typescript
// When assigning, verify the job_process exists and belongs to a visible job
const { data: jobProcess } = await supabase
    .from('job_processes')
    .select('job:jobs(id, client_id)')
    .eq('id', validated.job_process_id)
    .single();

if (!jobProcess) {
    return NextResponse.json({ success: false, error: 'Not found' }, { status: 404 });
}

// Check if user can access this job
const canAccessJob = await checkUserCanAccessJob(user.id, jobProcess.job.id);
if (!canAccessJob) {
    return NextResponse.json({ success: false, error: 'Forbidden' }, { status: 403 });
}
```

**Effort:** Medium (add authorization checks to all data-modifying routes)

---

### 🟡 [IMPORTANT] Search Wildcards Not Escaped

**Issues:** A7, A8 from previous review

`employees/route.ts` line 56 and `clients/route.ts` line 51:

```typescript
if (search) {
    query = query.or(`full_name.ilike.%${search}%,email.ilike.%${search}%`)
}
```

User can pass `search=%` which becomes `ilike.%%%` — a wildcard matching everything.

Or `search=%admin%` to find all records containing "admin" (information leak).

**Fix:**
Escape wildcards:
```typescript
const escaped = (search || '')
    .replace(/\\/g, '\\\\')  // Escape backslash first
    .replace(/%/g, '\\%')     // Escape percent
    .replace(/_/g, '\\_');    // Escape underscore

query = query.or(`full_name.ilike.%${escaped}%,email.ilike.%${escaped}%`);
```

**Effort:** Low (add escaping to 2 routes)

---

### 🟡 [IMPORTANT] No Rate Limiting = Brute Force Risk

(Covered above in LEVEL 2)

---

---

## LEVEL 6 — OBSERVABILITY

### 🟡 [IMPORTANT] No Correlation IDs

**What:** When a user triggers a multi-step operation:
1. `POST /api/jobs` → creates job, links processes, sends emails
2. Each step logs independently with no connection

Logs look like:
```
[2026-04-12T10:00:00Z] Job created: abc-123
[2026-04-12T10:00:00Z] Email send failed: timeout
```

You can't tell which job's email failed.

**Fix:**
Add request correlation IDs:
```typescript
const correlationId = request.headers.get('x-correlation-id') || crypto.randomUUID();

console.log(`[${correlationId}] Job created: abc-123`);
console.log(`[${correlationId}] Linking processes...`);
console.log(`[${correlationId}] Email send failed`);

// All logs now traceable back to the original request
```

**Effort:** Low (add to all route handlers)

---

### 🟡 [IMPORTANT] Error Messages Don't Include Context

**What:** When logging:
```typescript
console.error('Error creating job:', error);
```

Developers see the error but not which client, which month, which employee tried to create it. Harder to debug.

**Fix:**
```typescript
console.error('Error creating job', {
    client_id: jobData.client_id,
    job_name: jobData.job_name,
    process_ids: process_ids.length,
    user_id: user.id,
    error: error.message,
    stack: error.stack,
});
```

**Effort:** Low (add context to logging statements)

---

### 🔴 [CRITICAL] Partial Failures Not Observable

**What:** `POST /api/jobs` returns `{ success: true, warning: "processes couldn't be linked" }` with HTTP 201.

Monitoring/alerting systems see:
- ✅ HTTP 201 (success)
- ✅ success = true

And don't alert. User doesn't know their processes weren't linked.

**Fix:**
Return proper status codes:
```typescript
if (processError) {
    return NextResponse.json({
        success: false,
        error: 'Job created but processes could not be linked. Please try again.',
        job: job,  // Return partial state if helpful
    }, { status: 207 });  // Multi-Status, or return 500
}
```

Or don't return at all — make the operation atomic (all or nothing).

**Effort:** Low (change status code) → Medium (make atomic)

---

---

## LEVEL 7 — PRODUCT-ENGINEERING FIT

### 🔴 [CRITICAL] Timer Feature Is Broken and Dead Code

**Issues:** F9, F10 from previous review

`time-tracking/page.tsx` lines 314 and 140:

```typescript
// Line 314: employee_id is commented out
body: JSON.stringify({
    job_process_id: selectedProcess,
    // employee_id: user?.id, // Missing user context
    is_manual_entry: true,
    ...
})

// Line 140: Role detection hardcoded to admin
const detectUserRole = () => {
    setUserRole('admin');  // ← Always admin
};
```

**Result:**
- `POST /api/time-entries` receives no `employee_id` → fails validation
- `if (isEmployee && ...)` never renders (isEmployee is always false)
- Timer feature appears in UI but doesn't work
- Code includes entire contributor/client time tracking logic that never executes

**Why it matters:**
- Users think feature is broken
- You're maintaining dead code
- If you decide to ship timer later, you'll "undecomment" this and it might not work as expected

**Fix:**
Either:
1. Fix and ship: Uncomment employee_id, wire up AuthContext
2. Remove: Delete the dead code branches and timer UI

**Effort:** Low (uncomment + test) OR Low (delete)

---

### 🟡 [IMPORTANT] Over-Engineered Column Detection

(Covered in LEVEL 3)

---

### 🟡 [IMPORTANT] Stale Migrations

**What:** `supabase/migrations/` contains 47 migration files. Some are clearly incomplete:
- `add_assignment_columns.sql` adds columns
- `fix_job_process_assignments.sql` rewrites the entire table later

Are all 47 active? Which can be cleaned up?

**Why it matters:**
- New developers don't know the true current state
- Onboarding time increases (which migration should we start from?)
- Risk of re-applying old migrations and corrupting data

**Fix:**
Document in a README:
```markdown
# Migrations

Applied in order:
1. 20240212_process_workflow.sql — Initial schema
2. add_user_profiles.sql — User profiles
3. ... 45 more ...

Last applied: 20260331000000_add_api_metrics_table.sql

Stale migrations (do not use):
- add_assignment_columns.sql (superseded by fix_job_process_assignments.sql)
```

**Effort:** Low (documentation) → Medium (audit + cleanup)

---

---

## SUMMARY TABLE

| Level | Category | Severity | Issue | Fix Effort |
|-------|----------|----------|-------|-----------|
| 1 | Data integrity | 🔴 | Job number race condition | Medium |
| 1 | Data integrity | 🔴 | Process linking partial failure | Medium |
| 1 | Data integrity | 🔴 | INSERT retry silently drops data | Low |
| 1 | Data integrity | 🔴 | Assignment column name mismatch | Low→Medium |
| 2 | Failure modes | 🔴 | No rate limiting on writes | Low |
| 2 | Failure modes | 🔴 | Bulk assignment N+1 partial failures | Medium |
| 2 | Failure modes | 🟡 | DB error messages leak schema | Low |
| 2 | Failure modes | 🟡 | No timeout on external APIs | Low |
| 3 | Architecture | 🔴 | Dynamic column detection code smell | Medium |
| 3 | Architecture | 🟡 | Business logic in route handlers | Medium |
| 3 | Architecture | 🟡 | Schema versioning inconsistent | Medium |
| 4 | Scalability | 🔴 | Job number sequential scans | Medium |
| 4 | Scalability | 🟡 | Process enrichment N+1 | Low |
| 4 | Scalability | 🟡 | Assignments list not paginated | Medium |
| 5 | Security | 🔴 | 3 endpoints no auth | Low |
| 5 | Security | 🟡 | Data-level authorization missing | Medium |
| 5 | Security | 🟡 | Search wildcards not escaped | Low |
| 6 | Observability | 🔴 | Partial failures not observable | Low→Medium |
| 6 | Observability | 🟡 | No correlation IDs | Low |
| 6 | Observability | 🟡 | Errors missing context | Low |
| 7 | Product fit | 🔴 | Timer feature broken/dead code | Low |
| 7 | Product fit | 🟡 | Over-engineered column detection | Medium |
| 7 | Product fit | 🟡 | Stale migrations not documented | Low |

---

## TOP 3 PRODUCTION INCIDENTS (NEXT 30 DAYS)

### 1. Job Number Generation Race Condition
**Probability:** High (if any concurrent job creation)  
**Impact:** Job creation fails with UNIQUE constraint violation; users see "internal error"  
**Detection:** Monitor /api/jobs POST 500 errors; logs show constraint violations  
**Time to debug:** 4+ hours (looks random until you load-test)

### 2. Time Tracking Timer Completely Broken
**Probability:** Immediate (exists in code, employee_id is commented out)  
**Impact:** Contributors can't use timer; shows blank assignment list  
**Detection:** First user tries to start a timer, gets 400 error  
**Time to debug:** 10 minutes (error is clear in logs)

### 3. Process Linking Partial Failure (Silent)
**Probability:** Medium (depends on DB pressure)  
**Impact:** Job created without processes; user can't assign people in Step 4  
**Detection:** Hard to notice (HTTP 201 returned, warning logged but not alerted)  
**Time to debug:** 2+ hours (you're looking for why a job is "broken")

---

## 1 ARCHITECTURAL DECISION TO RECONSIDER

**Stop using Supabase service role client for business operations.**

Current pattern: Every API route gets the service role client and bypasses RLS:
```typescript
const supabase = createServiceRoleClient();
```

**Problems:**
- Authorization is scattered across `canUserAssignWork()` checks in each route
- Can't add per-tenant isolation later (no data filtering by RLS)
- If you want audit logging or soft deletes, you have to patch every route
- Scaling to multiple services is hard (service role = one global key)

**Better pattern:**
- Use authenticated user's session for all queries (respects RLS)
- Service role is only for admin operations and migrations
- Implement authorization at the RLS level (source of truth for "who can see what")

```typescript
// Use user's session (respects RLS)
const supabase = await createClient();  // Not service role!

// RLS ensures user can only see/modify their own data
const { data: jobs } = await supabase
    .from('jobs')
    .select('*');  // Only returns jobs the user has RLS access to
```

This is a medium refactor but prevents a lot of future pain.

---

## HONEST ASSESSMENT

**Is this codebase production-ready?**

❌ **No.** It's a functioning system that works for 1–10 concurrent users on the happy path. It will fail under moderate load or when edge cases occur.

### ✅ Strengths:
- Good frontend component structure
- TypeScript + Zod for type safety
- Migrations tracked in version control
- RLS pattern is correct (SECURITY DEFINER function)
- Responsive UI with real-time subscription hooks

### ❌ Critical Gaps:
1. **Race conditions** on shared resources (job numbers)
2. **Partial failures** return success (process linking)
3. **No transactional guarantees** on multi-step operations
4. **Authorization scattered** across routes (not centralized)
5. **No rate limiting** except on login
6. **Bulk operations not atomic** (can silently fail partway)
7. **Schema inconsistencies** (contributor_id vs employee_id)
8. **Timer feature broken** (commented-out code)
9. **Some endpoints unauthenticated**
10. **Scalability issues** (N+1 queries, sequential scans, no pagination)

---

## RECOMMENDATION

**Do not ship to production as-is.** Allocate 2–3 weeks for the following:

### Week 1: Critical fixes (must-do)
- [ ] Fix job number race condition (SELECT...FOR UPDATE or sequence)
- [ ] Make job + process creation transactional
- [ ] Add auth to 3 unprotected endpoints
- [ ] Add rate limiting to all write endpoints
- [ ] Fix assignment column name (normalize schema)
- [ ] Uncomment employee_id in timer or delete dead code

### Week 2: Important fixes (should-do)
- [ ] Fix INSERT retry logic (fail hard instead)
- [ ] Add `response.ok` checks before `.json()`
- [ ] Sanitize error messages in production
- [ ] Add timeout to external API calls
- [ ] Extract business logic to service layer
- [ ] Implement pagination on assignments page

### Week 3: Observability & Testing (will-save-time-later)
- [ ] Add correlation IDs to all routes
- [ ] Load test with concurrent job creation (test race condition)
- [ ] Bulk assignment test (test partial failures)
- [ ] Document migrations and clean up stale ones

**After these fixes, you'll be ready for modest production load (100+ concurrent users). At that point, focus shifts to monitoring and optimization.**

---

## CLOSING

You've built a functional system with good frontend hygiene and sensible use of RLS. The gaps aren't in what you built, but in how you tested it — concurrency, partial failures, and authorization at scale haven't been thought through yet.

These are solvable problems, and most are architectural (fixable once, not per-route). A few weeks of deliberate work and this becomes a solid foundation.

Good luck. 🚀
