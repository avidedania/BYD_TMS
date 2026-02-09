# Database Schema Analysis for Search Implementation

## Tables and Columns

### tasks
- `id` UUID PRIMARY KEY
- `job_id` UUID (FK to jobs)
- `task_name` VARCHAR(255)
- `description` TEXT
- `status` VARCHAR(50) - 'pending', 'in_progress', 'completed', 'blocked'
- `due_date` DATE
- `created_by` UUID (FK to admins)
- `created_at` TIMESTAMPTZ
- `updated_at` TIMESTAMPTZ

**Note**: NO `client_id` or `priority` columns

### jobs
- `id` UUID PRIMARY KEY
- `client_id` UUID (FK to clients)
- `job_name` VARCHAR(255)
- `description` TEXT
- `status` VARCHAR(50) - 'active', 'on_hold', 'completed', 'cancelled'
- `start_date` DATE
- `end_date` DATE
- `created_by` UUID (FK to admins)
- `created_at` TIMESTAMPTZ
- `updated_at` TIMESTAMPTZ

### clients
- `id` UUID PRIMARY KEY
- `email` VARCHAR(255)
- `full_name` VARCHAR(255)
- `company_name` VARCHAR(255)
- `phone` VARCHAR(50)
- `address` TEXT
- `is_active` BOOLEAN
- `created_at` TIMESTAMPTZ
- `updated_at` TIMESTAMPTZ

### task_assignments
- `id` UUID PRIMARY KEY
- `task_id` UUID (FK to tasks)
- `assigned_to` UUID (FK to employees)
- `status` VARCHAR(50)
- `assigned_at` TIMESTAMPTZ
- `started_at` TIMESTAMPTZ
- `completed_at` TIMESTAMPTZ
- `notes` TEXT
- `created_at` TIMESTAMPTZ
- `updated_at` TIMESTAMPTZ

**Note**: Column is `assigned_to`, NOT `employee_id`

## Relationships

- tasks → jobs (via job_id)
- jobs → clients (via client_id)
- task_assignments → tasks (via task_id)
- task_assignments → employees (via assigned_to)

**To get client from task**: task.job_id → job.client_id → client
