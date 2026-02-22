# Task Management & Client Collaboration Platform

A comprehensive task management system with time tracking for creative agencies.

## Tech Stack

- **Frontend:** Next.js 14 (App Router) + TypeScript
- **Database:** Supabase (PostgreSQL)
- **UI:** shadcn/ui + Tailwind CSS
- **Storage:** Supabase Storage
- **Real-time:** Supabase Realtime

## Project Structure

```
task-management-system/
├── app/
│   ├── (auth)/
│   │   ├── login/
│   │   └── reset-password/
│   ├── (dashboard)/
│   │   ├── admin/
│   │   ├── employee/
│   │   └── client/
│   └── api/
├── components/
│   ├── ui/          # shadcn/ui components
│   ├── auth/        # Authentication components
│   ├── dashboard/   # Dashboard components
│   └── shared/      # Shared components
├── lib/
│   ├── supabase/    # Supabase client configuration
│   └── utils/       # Utility functions
└── types/           # TypeScript type definitions
```

## Setup Instructions

### 1. Install Dependencies

```bash
npm install
```

### 2. Environment Variables

Copy `.env.example` to `.env.local` and fill in your Supabase credentials:

```env
NEXT_PUBLIC_SUPABASE_URL=your-project-url.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=your-anon-key
SUPABASE_SERVICE_ROLE_KEY=your-service-role-key
```

### 3. Run Development Server

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) in your browser.

## Features

### Phase 1: Foundation ✅
- Authentication & sessions
- User management (Admin, Employee, Client roles)
- Role-based access control
- Profile photos
- Admin dashboard

### Phase 2: Core Features (In Progress)
- Job management
- Task management
- ⏱️ Time tracking (start/stop timer, manual entry)
- Email notifications
- Dashboards for all roles

### Phase 3: Collaboration (Planned)
- File uploads with versioning
- Real-time comments
- ⏱️ Time reports & analytics
- Activity timeline

### Phase 4: Launch (Planned)
- Testing & QA
- Deployment
- Training & documentation

## Development Progress

See `task.md` in the artifacts directory for detailed progress tracking.

## Shared utilities (lib/)

- **`lib/supabase/service.ts`** – `createServiceRoleClient()`  
  Use in API routes or server code when you need to bypass RLS (e.g. login, admin ops, listing all jobs/clients/employees, activity logging). Prefer `lib/supabase/server.ts` when you need the current user’s session (cookies).

- **`lib/user-type.ts`** – `resolveUserType(userId, supabase)`  
  Resolves a user ID to `'admin' | 'employee' | 'client' | null` by checking the admins, employees, and clients tables. Use in middleware (session redirect), activity logging, or any place you need “which role is this user?”. Pass the same Supabase client you’re already using (e.g. server or service-role).

- **`lib/job-process-assignments.ts`** – `getContributorColumnName(supabase)`  
  Returns `'contributor_id'` or `'employee_id'` for the `job_process_assignments` table (supports DBs that still use the old column name). Use in any API that reads/writes that table so it works before and after the migration.

## Documentation

- **Phase 1 Plan:** See `phase1_implementation_plan.md`
- **Time Tracking Spec:** See `time_tracking_feature.md`
- **Master Plan:** See `master_implementation_plan.md`
- **Quick Reference:** See `quick_reference.md`

## License

Proprietary - ByDesigner
