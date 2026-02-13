# Revision of Processes – Implementation Plan

## 1. Overview

- **Goal**: When a client asks for changes after a process is completed, the admin can create a **revision** of that process. The same process (same job, same process template) is assigned again with a revision mark. Workflow (assignments, comments, time tracking, attachments, description) is identical to a normal process; only the **revision flag** and **display label** differ.
- **Scope**: Use a **revision flag** on the existing `job_processes` table and, where useful, keep revision data linked so job, contributors, start/end, description, attachments, comments, and time tracking are all connected the same way as normal processes. No separate “revision approval” workflow for now.

---

## 2. Data Model (Flag + Same Table, Job-Connected)

### 2.1 Approach: Extend `job_processes` (no new table for “revision entity”)

- Revisions are **new rows** in `job_processes` with the same `job_id` and same `process_id` (or `process_lookup_id`), so the same process in the same job can appear multiple times (once original + N revisions).
- All existing links stay the same:
  - **Job** → `job_processes.job_id`
  - **Contributors** → `job_process_assignments` (same as now; each revision row gets its own assignments)
  - **Start/end, description, attachments** → `job_process_assignments` (and any existing fields on `job_processes`)
  - **Comments** → `comments.job_process_id` (each revision has its own `job_process_id`)
  - **Time tracking** → `time_entries` → `job_process_assignments` (unchanged)

### 2.2 New columns on `job_processes`

| Column                      | Type    | Nullable | Description |
|----------------------------|---------|----------|-------------|
| `is_revision`              | BOOLEAN | NOT NULL, DEFAULT false | True if this row is a revision. |
| `revision_of_job_process_id` | UUID   | NULL     | FK to `job_processes(id)`. The original (or previous) job_process this revision is for. NULL for non-revisions. |
| `revision_number`          | INTEGER | NULL     | 1, 2, 3… per “logical process” in the job. NULL for non-revisions. |

- **Constraint change**: Current `UNIQUE(job_id, process_id)` (or `job_id, process_lookup_id`) must be relaxed so we can have multiple rows for the same job+process when `is_revision = true`.
  - **Option A**: Drop the unique constraint and enforce “only one non-revision per (job_id, process)” in app/API.
  - **Option B**: Use a **partial unique index**: one row per `(job_id, process_id)` where `is_revision = false`; allow multiple rows when `is_revision = true`.

### 2.3 Revision number rule

- For a given “logical process” in a job (original + its revisions), `revision_number` = 1 for first revision, 2 for second, etc.
- Derivation: either
  - count rows where `revision_of_job_process_id = <original_id>` and set new row’s `revision_number = count + 1`, or
  - take `MAX(revision_number)` among rows that are revisions of the same “lineage” and add 1. (If we always store `revision_of_job_process_id` pointing to the **original** job_process, then “revisions of same process” = same `revision_of_job_process_id`; then revision_number = count(revisions of that original) + 1.)

---

## 3. Same Job, Multiple Processes, Multiple Revisions

- One job has many `job_processes` (many processes).
- Each of those can have **multiple revisions** (multiple rows: 1 original + N with `is_revision = true` and `revision_of_job_process_id` set).
- All three dashboards will show both original and revision rows (with a clear “Revision N” label/badge).

---

## 4. Who Sees Revisions (All Three Dashboards)

- **Admin**: Sees all job processes including revisions; can create revisions and assign (same or different contributors).
- **Contributor**: Sees assigned processes including revision rows (e.g. “Initial Client Meeting – Revision 1”).
- **Client**: Sees job processes for their jobs including revisions (e.g. in My Jobs / process list).

No extra permission logic beyond existing RLS; revision rows are just normal `job_processes` rows with `is_revision = true`.

---

## 5. Revision Flag and Visibility (All Dashboards)

- **Storage**: `job_processes.is_revision` and `revision_number` (and optionally `revision_of_job_process_id` for “revision of which process”).
- **UI**: Everywhere a process name is shown, if `is_revision === true` show a clear indicator:
  - **Option A**: “Process Name – Revision N” (e.g. “Initial Client Meeting – Revision 1”).
  - **Option B**: Process name + badge “Revision 1” (or “Revision N”).
- Apply this in:
  - Admin: Assign Process list, View Assigned Process dialog, any process dropdowns/lists.
  - Contributor: My Processes / assigned process list and detail.
  - Client: My Jobs process list and process detail.

---

## 6. Who Can Be Assigned to a Revision

- **Not fixed**: Revision can be assigned to the **same** contributor(s), **different** contributor(s), or **multiple** contributors, same as a normal process.
- Re-use existing assignment UI: multi-select contributors when creating the revision assignment.

---

## 7. Flow Same as Normal Process

- Creating a revision = **create new `job_processes` row** (with revision fields set) + **create `job_process_assignments`** (one or more).
- After that: status, progress, comments, time entries, attachments, description, start/end dates work exactly as for a normal process. No separate “revision approval” step for now.

---

## 8. New Assignment = New Comments / Time

- Each revision is a **new** `job_process_id`. So:
  - **Comments**: New assignment ⇒ new `job_process_id` ⇒ new comment thread (existing `comments.job_process_id`).
  - **Time tracking**: New assignment ⇒ new `job_process_assignments` ⇒ time entries tied to that assignment. So revision has its own comments and time logs; no mixing with the original.

---

## 9. Process Name Display: “Revision 1” or Revision Flag

- **Display name**: Use “Process Name – Revision N” (e.g. “Initial Client Meeting – Revision 1”) or process name + a “Revision N” badge so users clearly see it’s a revision. Prefer a single, consistent pattern across Admin, Contributor, and Client (e.g. always “Process Name – Revision N” in titles/lists and optionally a small “Revision” badge).

---

## 10. Admin UI: “Assign Process” – Revision Path

- **Step 1 – Job first**: Admin selects **Job** (e.g. after Client, or directly “Job” first as per your flow).
- **Step 2 – Normal vs Revision**:
  - **Normal**: Current behavior – choose a process from the list of processes available for that job (existing behavior; may be “all processes for job” or “unassigned processes” depending on current UX).
  - **Revision**: Show only **processes that already exist in that job** (i.e. existing `job_processes` for that `job_id`), so admin can choose “**Which process is this a revision of?**” (e.g. “Initial Client Meeting”, “Requirement Gathering”).
- **Step 3**:
  - **Normal**: Select process (current flow); then contributors, dates, etc.
  - **Revision**: After selecting “revision of which process”, backend **creates a new `job_processes` row** (same `job_id`, same `process_id`, `is_revision = true`, `revision_of_job_process_id = <selected job_process id>`, `revision_number` computed). Then same contributor/date/description flow as normal.
- **Step 4**: Contributors, start/end, priority, description, etc. (same for both paths).

---

## 11. Implementation Checklist (High Level)

1. **Database**
   - Add `is_revision`, `revision_of_job_process_id`, `revision_number` to `job_processes`.
   - Adjust unique constraint (drop or partial unique) so multiple revision rows per (job_id, process_id) are allowed.
   - Optional: index on `revision_of_job_process_id` for “list revisions of this process”.

2. **APIs**
   - **GET job-processes**: Return new fields; optionally filter “only originals” / “include revisions” if needed for dropdowns.
   - **POST job-processes** (or dedicated “create revision”): When creating a revision, insert new `job_processes` with revision fields set and compute `revision_number`; then create assignments as today.
   - **GET job-process-assignments**: Already per job_process; no change except frontend will show revision label.

3. **Admin – Assign Process**
   - Add “Normal” vs “Revision” (e.g. radio or toggle).
   - If Revision: after Job selection, load only **existing job processes for that job**; dropdown “Which process is this a revision of?”. On submit, call API to create revision row + assignments.
   - If Normal: keep current “select process” behavior (from job’s processes or template; ensure we don’t duplicate existing logic).

4. **Display name helper**
   - Central helper: given `job_process` (with `process`, `is_revision`, `revision_number`), return `process.name + (is_revision ? ` – Revision ${revision_number}` : '')`. Use everywhere we show process name (admin, contributor, client).

5. **Admin / Contributor / Client dashboards**
   - Wherever job processes or assignments are listed/detailed, use the display name and optionally a “Revision” badge; ensure revision rows are included in lists (no filtering out).

6. **Comments & time**
   - No schema change; new `job_process_id` per revision ⇒ new comments and time entries automatically.

---

## 12. Optional / Later

- **New table**: Not required for MVP; the “new table” idea is satisfied by “new row in `job_processes`” with revision fields and all relations (job, assignments, comments, time) connected the same way. If later you want a dedicated `process_revisions` table for analytics, we can add it and link it to `job_processes.id`.
- **Approval workflow**: Not in scope for now.

---

## 13. Summary

| Item                         | Decision |
|------------------------------|----------|
| Storage                      | Flag + same table; new row per revision in `job_processes`; job/contributors/dates/description/attachments/comments/time all connected as today. |
| Same job, multiple processes | Yes; each process can have multiple revisions. |
| Visibility                   | Admin, Contributor, Client all see revisions with a clear “Revision N” label. |
| Revision flag in UI           | New row + `is_revision`; show “Process Name – Revision N” (or badge) on all three dashboards. |
| Who is assigned              | Same or different or multiple contributors; same assignment flow as normal. |
| Flow                         | Same as normal process after the revision row is created. |
| Comments / time              | New assignment ⇒ new comments and time (new `job_process_id`). |
| Process name                 | “Process Name – Revision 1” (or revision badge). |
| Admin flow                   | Job first → then “Normal” vs “Revision” → if Revision, choose “which process (in that job) is this a revision of?” → then create revision row + assign. |

Once you confirm this plan, next step is to implement: migration → API changes → Admin “Assign Process” revision path → display name + badges across all three dashboards.
