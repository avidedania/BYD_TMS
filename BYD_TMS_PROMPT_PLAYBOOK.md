# BYD_TMS Prompt Playbook

Use these prompts directly in Cursor. They are tailored for this project (`Next.js + Supabase + API routes + admin/contributor/client dashboards`).

---

## 1) Session Starter (Paste First)

```text
You are the lead senior engineer for BYD_TMS.
Stack: Next.js app router, Supabase (Postgres + auth), API routes, role-based dashboards (admin/contributor/client).

Rules for this session:
1) Design before coding.
2) Always include auth + authorization checks in backend routes.
3) Prefer server-enforced permissions over frontend checks.
4) Flag tradeoffs before implementation.
5) Include scaling concerns (100k+ rows) in design.
If requirements are ambiguous, ask concise clarifying questions first.
```

---

## 2) Feature Design Before Code

```text
Before writing code for [FEATURE], provide:
- Data model/table changes (columns, constraints, indexes, migration notes)
- API contract (request, response, errors, auth requirements)
- UI states (loading, empty, error, success, edge states)
- Role permissions (admin/contributor/client)
- Failure modes and race conditions
- Test plan (manual + automated)

Do not write code yet. Wait for approval.
```

---

## 3) Security/RBAC Audit Prompt

```text
Audit this implementation for security and authorization gaps.
Focus on:
- Missing session checks in API routes
- Missing role checks
- Trusting user IDs/roles from client-side state or headers
- Overexposed fields in API responses
- Service-role usage without strict guardrails

Return:
1) findings ranked High/Medium/Low
2) exploit scenario for each High finding
3) exact file-level fixes
```

---

## 4) Performance Audit Prompt

```text
Assume this system has 1M+ rows in jobs, assignments, time_entries.
Find performance risks:
- N+1 queries
- Overfetching and select(*)
- Missing pagination
- Expensive client-side filtering that should be server-side
- Duplicate/redundant fetches
- Realtime refetch storms

Return:
- Top bottlenecks ranked by impact
- Quick wins (<1 day)
- Structural fixes (1-2 sprints)
- Expected effect (latency/payload/query count)
```

---

## 5) Responsive UI Audit Prompt

```text
Audit responsiveness for admin, contributor, and client dashboards.
Find:
- Fixed widths/min-widths causing overflow
- Dense table layouts on mobile
- Dialogs with cramped actions/controls
- Filter bars that wrap badly

Return:
- File paths + concrete class-level fixes
- Priority order (critical first)
- Suggested mobile fallback pattern (cards/list vs table)
```

---

## 6) Production Debug Prompt (3am Mode)

```text
Production issue: [ERROR/BEHAVIOR]
Context: BYD_TMS

Give me:
1) most likely causes ranked
2) exact checks to run (logs, API checks, SQL queries)
3) safest short-term fix
4) permanent fix
5) rollback strategy if fix fails
```

---

## 7) Migration Safety Prompt

```text
Design migration for [CHANGE].
Include:
- forward migration SQL
- rollback plan
- data backfill strategy (if needed)
- compatibility risks with existing code
- post-migration verification checklist

Call out any destructive operations and safer alternatives.
```

---

## 8) Code Review Prompt (Senior Style)

```text
Review this PR/changes like a senior engineer.
Focus on:
- correctness and regressions
- permission/auth leaks
- data integrity/race conditions
- maintainability and readability
- missing tests

Output:
1) must-fix issues
2) should-fix issues
3) nice-to-have improvements
4) final merge risk summary
```

---

## 9) “What Am I Missing?” Prompt

```text
Assume I am missing important things.
For [FEATURE], tell me:
- Top 3 product mistakes I might make
- Top 3 data model mistakes I might regret
- Top 3 operational/reliability risks

Be direct and specific to BYD_TMS.
```

---

## 10) Weekly Architecture Review Prompt

```text
Review the current BYD_TMS architecture and decisions.
What will hurt in 6 months if we keep going like this?
Prioritize by:
- risk
- impact
- effort to fix now vs later

Return a concrete refactor roadmap (now / next / later).
```

---

## 11) Pre-Deploy Checklist Prompt

```text
Generate a pre-deploy checklist for this release.
Include:
- migration safety checks
- auth/RBAC verification
- API response/error consistency
- performance checks (slow endpoints, payload sizes)
- responsive checks on core screens
- rollback and monitoring plan
```

---

## 12) Practical Workflow (Use Every Feature)

1. Run **Feature Design Before Code**
2. Approve design and implement
3. Run **Security/RBAC Audit**
4. Run **Performance Audit**
5. Run **Responsive UI Audit**
6. Run **Code Review Prompt**
7. Run **Pre-Deploy Checklist Prompt**

This sequence gives you senior-level coverage while still moving fast.

---

## 13) Scale Triggers (Do This Before It Hurts)

Use these thresholds to trigger proactive improvements. Do not wait for users to complain.

### A) Jobs table growth

- **At 10k jobs**
  - Enforce pagination on every jobs list API/UI.
  - Remove `select('*')` on list endpoints.
  - Ensure index coverage for common filters: `status`, `priority`, `created_at`.
- **At 50k jobs**
  - Split summary vs detail APIs.
  - Add query timing logs for `/api/jobs*`.
- **At 100k+ jobs**
  - Review archival strategy for old completed/cancelled jobs.
  - Add dashboard-level cached aggregates (short TTL).

### B) Assignments + job_processes growth

- **At 25k assignments**
  - Eliminate all N+1 enrichment paths.
  - Ensure indexes on `job_process_id`, `contributor_id`, `status`, `created_at`.
- **At 100k assignments**
  - Add specialized endpoints per screen (not one generic heavy endpoint).
  - Add idempotency rules for assignment creation/update flows.
- **At 250k+ assignments**
  - Evaluate partitioning by date/status for historical reads.

### C) Time entries growth

- **At 100k time_entries**
  - Strict page+limit everywhere (hard max).
  - Move expensive filtering to SQL joins/RPC.
- **At 500k time_entries**
  - Add reporting summary tables/materialized views for dashboard cards.
  - Separate “live recent data” from “historical report data”.
- **At 1M+ time_entries**
  - Partition by month/quarter.
  - Introduce retention + archival policy for raw logs.

### D) Activity logs and audit data

- **At 100k activity logs**
  - Batch user-name resolution or denormalize at write time.
- **At 1M logs**
  - Partition and retention windows.
  - Keep only required fields hot; archive cold data.

### E) Realtime + UI refresh behavior

- **If frequent writes start causing UI jitter**
  - Debounce subscription callbacks.
  - Narrow realtime filters by entity/user scope.
  - Replace full refetch with targeted cache invalidation.

### F) Release reliability

- **Every release**
  - Run auth/RBAC audit prompt + pre-deploy checklist prompt.
  - Verify migration safety + rollback steps.
- **When team grows beyond solo**
  - Require PR checklist for auth, performance, and responsive impacts.
  - Require at least one API contract test per critical route change.

---

## 14) Monthly Health Prompt (Copy/Paste)

```text
Run a monthly BYD_TMS scalability health check.
Use current row counts and API timings.
Tell me:
1) which threshold(s) we crossed
2) what must be done now
3) what can wait one month
4) top 3 risks if we do nothing
Give file-level recommendations and execution order.
```
