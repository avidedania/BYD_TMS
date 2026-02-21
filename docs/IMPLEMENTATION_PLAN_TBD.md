# BYD TMS – Implementation Plan (TBD Items)

**Purpose:** Single reference for agreed TBD work. Say "yes proceed" to start implementation in code.

---

## 1. Resizing for all pages (filters, tables, cards)

**Scope:** Ensure all main pages are responsive: filters wrap or collapse cleanly, tables don’t overflow on small screens, cards stack correctly.

**Implementation:**
- Audit: Admin (Dashboard, Jobs, Clients, Contributors, Processes, Assigned Processes, Time Tracking), Contributor (Dashboard, Assigned Processes, Time Tracking), Client (Dashboard, Jobs).
- Filters: Use `flex-wrap`, consistent `gap`, and min-widths so filter row wraps instead of overflowing; on small screens consider a “Filters” collapse or single-row compact layout.
- Tables: Wrap in `overflow-x-auto` or switch to card layout on small breakpoints where appropriate.
- Cards/grids: Use `grid-cols-1 sm:grid-cols-2 lg:grid-cols-*` (or similar) so columns stack on mobile.
- No new routes; only layout/CSS and responsive class changes.

---

## 2. Active remove + role access (contributors)

**Scope:**
- **Remove “Active” for contributors:** Stop showing and editing “Active” on Contributors (employees). Either remove from UI only and keep column in DB (treat all as active for listing/login), or deprecate over time.
- **Single permission:** The only permission for contributors is “Can assign work” (already implemented). No other role toggles for employees.
- **Assigner dashboard:** Contributors with “Can assign work” must have a complete experience: they already see “Assigned Processes” in the **admin** sidebar when they have `canAssignWork`. Today they use the **admin** layout for that. Ensure:
  - They can reach Assigned Processes (already done).
  - If they log in and land on contributor dashboard, add a clear entry point to “Assigned Processes” (e.g. link in contributor sidebar or a prominent card on contributor dashboard) so “their end of dashboard” is done.

**Implementation:**
- **Employees UI:** Remove “Active” checkbox and badge from Add/Edit Contributor and from the Contributors list. Optionally keep `is_active` in DB and API for backward compatibility but stop filtering by it for employees (or keep filtering in API if you still want to hide some users elsewhere).
- **Employees API:** If we keep `is_active` in DB, continue returning it but don’t require it in create/update from UI; list can show all employees without an “Active” filter, or keep filter for admin use only.
- **Assigner entry:** In **ContributorSidebar**, when `canAssignWork` is true, add a nav item “Assigned Processes” linking to `/admin_dashboard/assignments`. Contributor layout stays; they get one cross-area link. Ensure layout when they open that page is correct (they already use admin layout for that route if we keep current routing, or we keep the guard so only admin/canAssignWork can open it).

---

## 3. Contributor can assign jobs

**Status:** Already implemented (permission, APIs, sidebar, Assigned Processes page, “Can assign work” in Permissions). No extra work unless we add the assigner entry from section 2.

---

## 4. Bulk attachment / Bulk download – placement (no standalone section)

**Scope:** Bulk download of attachments stays as a feature but **does not** have its own top-level sidebar section. Move entry point into a more natural place.

**Implementation:**
- Remove **“Bulk Download”** from the main admin sidebar.
- Add entry point from **Jobs:** On the Jobs list page (admin), add a toolbar button or dropdown item: e.g. “Bulk download attachments” or “Download all attachments” that navigates to the existing `/admin_dashboard/bulk-download` page (or open it in a new tab). Optionally add the same action from a Job detail view (e.g. “Download all attachments for this job” can use the same page with job pre-selected if the page supports it).
- The bulk-download **page** remains; only the sidebar item is removed and the primary access is from Jobs.

---

## 5. Live updates without refresh

**Scope:** Where it makes sense, lists and counts update in place (realtime or short-interval polling) so users don’t have to refresh.

**Implementation:**
- Identify key lists: Assigned Processes (assignments), Job processes, Contributor dashboard stats, Notifications, Time entries (where already used, keep; extend if needed).
- Prefer **Supabase Realtime** for tables we already subscribe to (e.g. job_process_assignments); extend to jobs, job_processes, or notifications if not already covered.
- Where Realtime isn’t used, add **polling** (e.g. every 30–60s) for that page’s data, or a “Refresh” button that refetches.
- Document which pages use Realtime vs polling.

---

## 6. Notify contributor with pending/overdue on login

**Scope:** When a contributor lands on the app (dashboard or first load after login), they are clearly notified about pending and overdue tasks.

**Implementation:**
- On **Contributor dashboard** load (and optionally on contributor layout mount): fetch counts for **pending** and **overdue** assignments for the current user.
- Show a **banner or alert** at the top of the contributor dashboard (or a small badge in the header): e.g. “You have X pending and Y overdue tasks” with a link to “Assigned Processes” (or the relevant filter). Dismissible once per session is acceptable.
- Reuse existing APIs (e.g. job-processes by `contributor_id` or assignments) and derive pending/overdue from due dates and status.

---

## 7. Client dashboard preview

**Scope:** Improve or finalize the client dashboard “preview” (what the client sees when they log in). Left as a separate pass; no detail in this plan.

---

## 8. Client whole section pending

**Scope:** Broader client-side work (beyond dashboard preview) is explicitly left for later. No implementation in this plan.

---

## 9. Contributor-wise analytics dashboard update + history analysis

**Scope:** Contributor dashboard should show **analytics and history**: e.g. tasks completed, time spent, trends over time. “Rates maybe not” → we can skip or de-emphasise completion-rate percentages and focus on counts and time.

**Implementation:**
- **Tasks completed:** Count (and optionally list) of assignments completed by this contributor (e.g. this week / this month / all time). Use existing assignment + job_process APIs filtered by contributor and status = completed.
- **Time spent:** Total hours logged by this contributor (from time_entries) for a chosen period (e.g. this week, this month). Add or reuse an API that returns `SUM(duration)` (or equivalent) for the current user’s time entries.
- **Trends over time:** Simple trend, e.g. “Last 4 weeks”: tasks completed per week and/or hours per week. One new endpoint or extended endpoint that returns weekly aggregates for the logged-in contributor; contributor dashboard shows a simple chart or list.
- **History:** “Recent activity” or “History” section: list of recently completed processes (and optionally recent time logs) with job name, process name, completed date. Reuse job_processes + assignments + time_entries filtered by contributor.
- **UI:** Add one “Analytics” or “My activity” section (or sub-page) on the contributor dashboard with: tasks completed (count/list), time spent (current week/month), optional 4-week trend, and recent history. No “completion rate” percentage unless you add it later.

---

## 10. Admin – job % completion

**Scope:** Admin sees job-level completion percentage (e.g. to know how much of a job is done).

**Implementation:**
- **Definition:** Job completion % = (number of job_processes in a “completed” or “approved” state / total job_processes for that job) × 100 (or use your existing process status rules for “done”).
- **Where to show:** (A) Admin Jobs list: add a column “Completion %” or a small progress bar. (B) Admin Dashboard: optionally show top-level summary (e.g. average job completion or list of jobs with %). (C) Job detail view: show overall job % and per-process status.
- **API:** Add or extend jobs API to return `completion_percent` (or compute in frontend from job_processes). If computed server-side, one extra field on job object; if client-side, ensure job payload includes process counts or process list with statuses.

---

## 11. ETA credentials

**Scope:** Place to configure ETA-related credentials (e.g. for an external ETA service or API).

**Implementation:**
- **Env:** Document ETA-related env vars (e.g. `ETA_API_KEY`, `ETA_API_URL`) in `.env.example` and use them in any ETA integration.
- **Optional admin UI:** If you want admins to set ETA credentials from the app, add a simple “Settings” or “Integrations” section (admin only) with fields for ETA API key and base URL, stored in DB or env. If not needed yet, env-only is enough.
- No change to core auth; only configuration for ETA.

---

## Summary table

| # | Item | Action |
|---|------|--------|
| 1 | Resizing (all pages, filters) | Responsive layout/CSS audit and fixes |
| 2 | Active remove + role access | Remove Active from contributors UI; only “Can assign work”; add assigner entry (e.g. link in contributor sidebar) |
| 3 | Contributor can assign | Done |
| 4 | Bulk attachment position | Remove sidebar “Bulk Download”; add entry from Jobs page (toolbar/dropdown) |
| 5 | Live updates | Extend Realtime/polling for key lists |
| 6 | Pending/overdue notification | Contributor dashboard banner/count + link to Assigned Processes |
| 7 | Client dashboard preview | Left for later |
| 8 | Client whole section | Pending |
| 9 | Contributor analytics + history | Tasks completed, time spent, 4-week trend, recent history on contributor dashboard |
| 10 | Admin job % completion | Job completion % in Jobs list (and optionally dashboard/detail) |
| 11 | ETA credentials | Env docs + optional admin settings for ETA |

---

**Color palette:** Dropped per your note.

**Next step:** If you say **“yes proceed”**, implementation can start in this order (or in the order you prefer): 2 (Active + assigner entry) → 4 (Bulk download placement) → 1 (Resizing) → 6 (Pending/overdue) → 9 (Contributor analytics) → 10 (Job % completion) → 5 (Live updates) → 11 (ETA credentials).
