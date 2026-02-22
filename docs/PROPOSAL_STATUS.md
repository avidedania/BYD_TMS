# Project Proposal vs Implementation – Status

**Reference:** PROJECT PROPOSAL – Task Management & Client Collaboration Platform (ByDesigner / Nexaura, 18/01/2026)  
**Purpose:** What is done, what is left, and what is implemented differently or beyond scope. **No code changes** – analysis only.

---

## 1. USER MANAGEMENT & AUTHENTICATION

### 1.1 User Account Creation & Management

| Proposal | Status | Notes |
|----------|--------|------|
| Up to 50 users (combined) | **Done** | No hard cap in code; scales. |
| Full Name (max 100 chars) | **Done** | Stored; UI/DB allow. |
| Email (unique, login) | **Done** | Used for login. |
| Phone (10-digit Indian) | **Done** | Optional in clients/employees. |
| User Role (Admin / Employee / Client) | **Done** | Roles enforced; UI uses "Contributor" for Employee. |
| Profile Photo (optional, JPG/PNG, max 2MB) | **Done** | Profile picture upload with 2MB limit. |

### 1.2 Secure Login System

| Proposal | Status | Notes |
|----------|--------|------|
| Email + password login | **Done** | Login page + `/api/auth/login`. |
| Min 8-char password | **Done** | Enforced on create/reset. |
| Password reset via email (24h validity) | **Left** | Reset is **admin-triggered** (new password set by admin), not “user requests link via email”. |
| Self-service password change after login | **Done** | `/api/profile/password` (current + new password). |
| Session timeout 24h inactivity | **Different** | Session handled by Supabase Auth; no explicit 24h inactivity timeout in app. |
| Rate limiting (5 attempts / 15 min) | **Left** | Not implemented. |

### 1.3 Role-Based Permissions

| Proposal | Status | Notes |
|----------|--------|------|
| Admin: full access, user/job/task management, assignments, reports, files, comment moderation | **Done** | Admin dashboard and APIs. |
| Employee: assigned jobs only, task status updates, file up/down, comments, personal dashboard, edit/delete own comments | **Done** | Contributor dashboard; “Employee” = Contributor in UI. |
| Client: view assigned jobs, progress, upload/download, comments, client dashboard, manage own comments | **Done** | Client dashboard and flows. |

### 1.4 Profile Management

| Proposal | Status | Notes |
|----------|--------|------|
| Users can edit name, phone, profile photo | **Done** | Profile page / API. |
| Password change by user | **Done** | Profile password route. |
| Email and role only by admin | **Done** | Email/role changed via admin user management. |

---

## 2. JOB MANAGEMENT

### 2.1 Job Creation Fields

| Proposal | Status | Notes |
|----------|--------|------|
| Job Title (max 200) | **Done** | `job_name` in DB/UI. |
| Description (max 2000) | **Done** | Optional. |
| Client selection | **Done** | Required. |
| Brand, Medium, Size, Quantity | **Done** | Optional; present in schema/forms. |
| Start Date, Deadline | **Done** | Optional/nullable. |
| Priority (Low/Medium/High) | **Done** | |
| Job Number auto (JOB-YYYY-##…) | **Done** | `add_job_number.sql` – JOB-YYYY-###. |

### 2.2 Job Assignment & Notifications

| Proposal | Status | Notes |
|----------|--------|------|
| Assign to one or multiple employees | **Done** | Via job processes + job_process_assignments (contributors). |
| Assign one client per job | **Done** | `client_id` on job. |
| Automatic email notifications to assigned users | **Left** | Notifications are **in-app only** (DB + UI); no email sending. |

### 2.3 Job Status Workflow

| Proposal | Status | Notes |
|----------|--------|------|
| Not Started, In Progress, Awaiting Client Feedback, Completed, On Hold | **Different** | App uses: **active**, **on_hold**, **completed**, **cancelled**. Process-level: pending, in_progress, completed, submitted_to_admin, submitted_to_client, approved, revision_requested. “Awaiting Client Feedback” is reflected via process status (e.g. submitted_to_client), not a separate job status. |

### 2.4 Job List & Filtering

| Proposal | Status | Notes |
|----------|--------|------|
| List view, 20 per page, pagination | **Different** | Pagination exists; default limit may differ (e.g. 100); configurable. |
| Filter by Client, Status, Priority, Assigned Employee | **Done** | Filters on jobs/list and search. |
| Sort by Deadline, Created, Job Number | **Done** | Sort options in place. |
| Search: Job Number (exact), Title (partial), Client (partial) | **Done** | Search API and UI. |

### 2.5 Detailed Job View

| Proposal | Status | Notes |
|----------|--------|------|
| Full job info, status, deadline/overdue, team, client, timestamps | **Done** | Job details dialogs / pages. |
| Activity timeline (last 50 activities) | **Done** | Activity logs with limit (e.g. 50); admin dashboard shows recent (e.g. 5). |

---

## 3. TASK MANAGEMENT

| Proposal | Status | Notes |
|----------|--------|------|
| Task Title (max 200), Description (max 1000) | **Done** | Tasks have title, description. |
| Assigned To (multi-select employees) | **Done** | Task assignments + job process assignments. |
| Due Date | **Done** | |
| Stage (optional dropdown) | **Different** | App uses **processes** (e.g. Design, Copy) and **job_processes** + **job_process_assignments**; no separate “Stage” dropdown with fixed list (Brief Collection, Mood Boards, etc.). Process names serve a similar role. |
| Task status: Not Started, Ongoing, Completed | **Done** | pending / in_progress / completed (and similar). |
| Employee task view (list, sort by due date/status, filter by status) | **Done** | Contributor views. |
| Job-specific task view, optional grouping by stage | **Done** | Job-level process/task views; grouping by process. |

---

## 4. COLLABORATION & COMMUNICATION

| Proposal | Status | Notes |
|----------|--------|------|
| Comments at job and task level | **Done** | Comments on jobs and job_processes (and tasks where used). |
| Plain text, max 1000 chars | **Done** | |
| Edit own within 5 minutes | **Left** | Edit/delete own comment exists; **no 5-minute edit window** enforced. |
| Delete own anytime; admin can delete any | **Done** | Ownership and admin checks. |
| Chronological (newest first), 20 per page, Load More | **Different** | Comments loaded with limit; “Load More” pattern exists for activity; comment pagination may differ. |
| Email to participants on new comment | **Left** | In-app notifications only; no email. |
| Client feedback via same commenting | **Done** | Clients use same comment system. |

---

## 5. FILE MANAGEMENT

| Proposal | Status | Notes |
|----------|--------|------|
| Max 50MB per file | **Left** | No 50MB check in attachment upload found; profile/avatar has 2MB/5MB. |
| Batch upload up to 5 files | **Different** | Multiple files supported; limit may differ. |
| 500MB total per job | **Left** | No per-job 500MB quota enforced. |
| Formats: PDF, DOCX, DOC, TXT, JPG, PNG, GIF, ZIP | **Done** | Upload and storage; types may be validated. |
| Job-level and task-level files | **Done** | Attachments by job/task. |
| Display: name, size, date, uploader | **Done** | |
| **Version control: last 3 versions** | **Left** | Single `attachments` row per upload; no version history or “last 3 versions” per file. |
| Single and bulk (ZIP) download | **Done** | Bulk download (ZIP) in admin. |
| Access by role (admin all, employee/client own jobs) | **Done** | RLS and API checks. |
| Delete: admin or uploader | **Done** | |
| Cloud storage (S3/Azure etc.) | **Different** | **Supabase Storage** used instead of raw S3/Azure. |

---

## 6. DASHBOARDS & REPORTING

### 6.1 Administrator Dashboard

| Proposal | Status | Notes |
|----------|--------|------|
| Total / Active / Completed / Overdue jobs | **Done** | Stats and charts. |
| Total users by role | **Done** | |
| Jobs by Status (pie), Jobs by Client (bar, top 10) | **Done** | Recharts. |
| Recent Activity (last 20) | **Done** | Activity feed (limit configurable). |
| Upcoming Deadlines (next 7 days) | **Done** | Upcoming deadlines section. |
| Quick: Create Job, Add User | **Done** | Buttons/links. |

### 6.2 Employee Dashboard

| Proposal | Status | Notes |
|----------|--------|------|
| My Total Jobs, Active Tasks, Completed (month), Overdue | **Done** | Contributor dashboard. |
| My Tasks list (title, job, due date, status, sort by due date/status, filter by status) | **Done** | |
| My Jobs list (number, title, client, status, deadline, sort) | **Done** | |
| Recent Activity (last 20) | **Done** | |

### 6.3 Client Dashboard

| Proposal | Status | Notes |
|----------|--------|------|
| My Total / Active / Completed / Awaiting Feedback | **Done** | Client dashboard metrics. |
| My Jobs (number, title, status, deadline, progress %, sort) | **Done** | |
| Recent Updates (last 20) | **Done** | |

---

## 7. NOTIFICATIONS

| Proposal | Status | Notes |
|----------|--------|------|
| **Email** notifications (user created, password reset, job/task assigned, status changes, comments, file uploads, deadline reminder 1 day before 9 AM) | **Left** | **No email sending.** All notifications are **in-app** (DB + NotificationBell / panel). |
| Plain text email format, link to details | **Left** | N/A without email. |
| User preference: single on/off for emails | **Left** | No email pref (in-app notifications exist). |

---

## 8. SEARCH & FILTERING

| Proposal | Status | Notes |
|----------|--------|------|
| Global search (Job Number, Title, Client Name), partial match, max 50 results | **Done** | Search API and header search. |
| Page-specific filtering (job list) | **Done** | As in 2.4. |

---

## 9. SECURITY & TECHNICAL SPECS

| Proposal | Status | Notes |
|----------|--------|------|
| Bcrypt, JWT, RBAC, HTTPS | **Different** | **Supabase Auth** (no custom bcrypt/JWT in app). RBAC and HTTPS as per hosting. |
| Session timeout 24h | **Different** | Supabase session; no explicit 24h. |
| Login rate limiting | **Left** | Not implemented. |
| SQL injection / XSS / CSRF mitigation | **Done** | Parameterized queries, framework/React, Supabase. |
| **Tech stack** | **Different** | **Proposal:** React, React Router, Axios, Chart.js, Tailwind/MUI, Node, Express, JWT, bcrypt, Multer, Nodemailer, PostgreSQL, S3/Azure. **Actual:** Next.js (React), Supabase (PostgreSQL, Auth, Storage, Realtime), Recharts, Tailwind, no Express/Nodemailer. |
| Performance (e.g. 50 users, 10k jobs, 50k tasks) | **Done** | Designed for similar scale; caching (e.g. Redis) in place. |
| Browser support | **Done** | Modern browsers. |

---

## 10. RESPONSIVE DESIGN

| Proposal | Status | Notes |
|----------|--------|------|
| Desktop, tablet, mobile | **Done** | Responsive layout and components. |
| Touch-friendly, readable typography | **Done** | |

---

## 11. SYSTEM ADMINISTRATION

| Proposal | Status | Notes |
|----------|--------|------|
| Admin: create/edit users, deactivate/reactivate, reset password, view/filter by role | **Done** | Admin user management and reset flows. |
| **Company Name** (header & emails) | **Different** | `NEXT_PUBLIC_APP_NAME` in env (e.g. “Task Management System”); no admin UI to change company name. |
| **Company Logo** (header, max 1MB) | **Left** | No logo upload or header logo in config. |
| **Job Number Prefix** (e.g. JOB-, max 10 chars) | **Left** | Fixed `JOB-YYYY-###` in DB; not configurable. |
| **Email From Name** | **Left** | No email sending; N/A. |

---

## 12. DELIVERABLES (from proposal)

| Proposal | Status | Notes |
|----------|--------|------|
| Deployed app, source code, DB schema, README, env template | **Done** | Next.js app, Supabase migrations, README, .env. |
| User manual / technical docs | **Different** | README and in-repo docs; no separate PDF manuals. |
| Training sessions | **Out of codebase** | |

---

## SUMMARY

### Done (implemented, aligned or close to proposal)

- User management (3 roles), profile, profile photo, login, self-service password change.
- Job creation (all listed fields), job number auto (JOB-YYYY-###), assignment to contributors and client.
- Job status workflow (different labels but equivalent behaviour), list/filter/sort/search, detailed job view, activity.
- Task creation/assignment, task status, employee and job-level task views.
- Comments at job/task level, edit/delete own, admin moderation; client feedback via comments.
- File upload (job/task), display (name, size, date, uploader), single and bulk download, access control, delete by admin/uploader.
- All three dashboards with metrics, charts, recent activity, upcoming deadlines, quick actions.
- In-app notifications (no email).
- Global search and page-level filtering.
- Security (Supabase Auth, RLS, parameterized access).
- Responsive UI.
- Admin user administration; admin-triggered password reset.

### Left (not implemented or not as specified)

- **Password reset via email** (24h link): only admin-triggered reset exists.
- **Login rate limiting** (5 attempts / 15 min): **implemented** (per email:role; Upstash Redis or in-memory fallback).
- **Session timeout** (explicit 24h inactivity): session handled by Supabase Auth; set JWT expiry to 24h in Supabase dashboard if desired.
- **Email notifications** (all events in proposal): **assignment email implemented** (Resend; when a contributor is assigned to a process they receive “You’ve been assigned a task” email). Other events still in-app only.
- **Comment edit within 5 minutes**: **implemented** (PUT /api/comments/[id] returns 403 if comment is older than 5 minutes).
- **File: 50MB max, 5-file batch, 500MB per job**: **50MB per file and 500MB per job enforced** in POST /api/attachments; 5-file batch not enforced (API is one file per request).
- **File versioning**: last 3 versions per file not implemented.
- **System config UI**: Company Name, Company Logo, Job Number Prefix, Email From Name (no admin UI; app name from env only).

### Extra / Different (implemented differently or beyond scope)

- **Technology:** Next.js + Supabase (no Express, no Nodemailer, no custom JWT/bcrypt); Supabase Storage instead of S3/Azure.
- **Job status values:** active / on_hold / completed / cancelled (and process-level submitted_to_client, approved, revision_requested) instead of exact proposal labels.
- **Task / process model:** Processes and job_process_assignments (contributors) instead of a separate “Stage” dropdown with fixed list; same intent, different structure.
- **Time tracking:** Full time tracking (start/stop, manual entry, reports) is **beyond proposal** (Section 13.2 lists time tracking as not in scope).
- **Real-time:** Supabase Realtime (WebSockets) for live updates; proposal did not specify real-time.
- **Pagination/defaults:** e.g. job list limit, comment page size – may differ from “20” where specified.
- **Company name:** From env only; no admin-editable system settings screen.

---

## Who can assign jobs/tasks?

- **Currently:** **Admins** and **contributors with “Can assign work”** can assign contributors to job processes. The `employees` table has a `can_assign_jobs` flag (default false); admins can set it in the Contributors (employees) form. Both assignment APIs enforce this (403 if the user is neither admin nor an employee with `can_assign_jobs`). The Assigned Processes sidebar link and page are shown only to users who can assign. 
---

## Where are passwords stored?

**Passwords are not stored in your app’s PostgreSQL database.** They are handled entirely by **Supabase Auth** (GoTrue):

- **Storage:** Supabase stores hashed passwords in its own `auth.users` table (managed by Supabase, not your schema).
- **Login:** The app calls `supabase.auth.signInWithPassword({ email, password })` in `/api/auth/login`; Supabase validates the password and returns a session.
- **Reset:** Admin-triggered password reset uses Supabase’s admin API to set a new password for a user. There is no “forgot password” email link flow yet.

Your `admins`, `employees`, and `clients` tables only store `id` (UUID from `auth.users`), `email`, `full_name`, etc.—never passwords.

---

## Deployment: Supabase DB + Azure (frontend/backend)

You can keep the database on **Supabase** and deploy the Next.js app (frontend + API routes) on **Azure** (e.g. Azure Static Web Apps, App Service, or Azure Container Apps). Set these environment variables on Azure so the app talks to your existing Supabase project:

- `NEXT_PUBLIC_SUPABASE_URL` – Supabase project URL  
- `NEXT_PUBLIC_SUPABASE_ANON_KEY` – Supabase anon key  
- `SUPABASE_SERVICE_ROLE_KEY` – Service role key (server-side only; keep secret)  
- `NEXT_PUBLIC_APP_URL` – Public URL of the app (e.g. `https://your-app.azurewebsites.net`) for emails and links  

No code change is required; the app uses these env vars. Optionally add `EMAIL_FROM`, `RESEND_API_KEY`, and `EMAIL_FROM_NAME` if you use the assignment email feature.

---

*Document generated from codebase analysis vs PROJECT PROPOSAL. Code updated as features are implemented.*
