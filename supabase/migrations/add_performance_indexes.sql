-- =====================================================
-- Add Performance Indexes
-- =====================================================
-- This migration adds indexes to frequently queried columns
-- to improve query performance
-- Safely handles missing tables/columns
-- =====================================================

-- Jobs table indexes
DO $$ 
BEGIN
    IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'jobs') THEN
        CREATE INDEX IF NOT EXISTS idx_jobs_status ON jobs(status);
        CREATE INDEX IF NOT EXISTS idx_jobs_client_id ON jobs(client_id);
        CREATE INDEX IF NOT EXISTS idx_jobs_priority ON jobs(priority) WHERE priority IS NOT NULL;
        CREATE INDEX IF NOT EXISTS idx_jobs_created_at ON jobs(created_at DESC);
        CREATE INDEX IF NOT EXISTS idx_jobs_end_date ON jobs(end_date) WHERE end_date IS NOT NULL;
        CREATE INDEX IF NOT EXISTS idx_jobs_job_number ON jobs(job_number) WHERE job_number IS NOT NULL;
    END IF;
END $$;

-- Tasks table indexes
DO $$ 
BEGIN
    IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'tasks') THEN
        CREATE INDEX IF NOT EXISTS idx_tasks_status ON tasks(status);
        CREATE INDEX IF NOT EXISTS idx_tasks_job_id ON tasks(job_id);
        CREATE INDEX IF NOT EXISTS idx_tasks_priority ON tasks(priority) WHERE priority IS NOT NULL;
        CREATE INDEX IF NOT EXISTS idx_tasks_due_date ON tasks(due_date) WHERE due_date IS NOT NULL;
        CREATE INDEX IF NOT EXISTS idx_tasks_created_at ON tasks(created_at DESC);
    END IF;
END $$;

-- Task assignments indexes
DO $$ 
BEGIN
    IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'task_assignments') THEN
        CREATE INDEX IF NOT EXISTS idx_task_assignments_task_id ON task_assignments(task_id);
        CREATE INDEX IF NOT EXISTS idx_task_assignments_assigned_to ON task_assignments(assigned_to);
    END IF;
END $$;

-- Job processes indexes
DO $$ 
BEGIN
    IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'job_processes') THEN
        CREATE INDEX IF NOT EXISTS idx_job_processes_job_id ON job_processes(job_id);
        CREATE INDEX IF NOT EXISTS idx_job_processes_status ON job_processes(status) WHERE status IS NOT NULL;
    END IF;
END $$;

-- Time entries indexes
DO $$ 
BEGIN
    IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'time_entries') THEN
        CREATE INDEX IF NOT EXISTS idx_time_entries_task_assignment_id ON time_entries(task_assignment_id);
        CREATE INDEX IF NOT EXISTS idx_time_entries_employee_id ON time_entries(employee_id);
        CREATE INDEX IF NOT EXISTS idx_time_entries_start_time ON time_entries(start_time DESC);
        CREATE INDEX IF NOT EXISTS idx_time_entries_end_time ON time_entries(end_time DESC) WHERE end_time IS NOT NULL;
    END IF;
END $$;

-- Activity logs indexes
DO $$ 
BEGIN
    IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'activity_logs') THEN
        CREATE INDEX IF NOT EXISTS idx_activity_logs_entity_type ON activity_logs(entity_type) WHERE entity_type IS NOT NULL;
        CREATE INDEX IF NOT EXISTS idx_activity_logs_created_at ON activity_logs(created_at DESC);
        CREATE INDEX IF NOT EXISTS idx_activity_logs_user_id ON activity_logs(user_id);
    END IF;
END $$;

-- Notifications indexes
DO $$ 
BEGIN
    IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'notifications') THEN
        CREATE INDEX IF NOT EXISTS idx_notifications_user_id ON notifications(user_id);
        CREATE INDEX IF NOT EXISTS idx_notifications_read ON notifications(is_read);
        CREATE INDEX IF NOT EXISTS idx_notifications_created_at ON notifications(created_at DESC);
    END IF;
END $$;

-- Comments indexes (task_id and job_id are optional)
DO $$ 
BEGIN
    IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'comments') THEN
        CREATE INDEX IF NOT EXISTS idx_comments_job_id ON comments(job_id) WHERE job_id IS NOT NULL;
        CREATE INDEX IF NOT EXISTS idx_comments_task_id ON comments(task_id) WHERE task_id IS NOT NULL;
        CREATE INDEX IF NOT EXISTS idx_comments_created_at ON comments(created_at DESC);
    END IF;
END $$;

-- Attachments indexes (task_id and job_id are optional)
DO $$ 
BEGIN
    IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'attachments') THEN
        CREATE INDEX IF NOT EXISTS idx_attachments_job_id ON attachments(job_id) WHERE job_id IS NOT NULL;
        CREATE INDEX IF NOT EXISTS idx_attachments_task_id ON attachments(task_id) WHERE task_id IS NOT NULL;
        CREATE INDEX IF NOT EXISTS idx_attachments_created_at ON attachments(created_at DESC);
    END IF;
END $$;

-- Employees indexes
DO $$ 
BEGIN
    IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'employees') THEN
        CREATE INDEX IF NOT EXISTS idx_employees_department ON employees(department) WHERE department IS NOT NULL;
        CREATE INDEX IF NOT EXISTS idx_employees_is_active ON employees(is_active);
    END IF;
END $$;

-- Clients indexes
DO $$ 
BEGIN
    IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'clients') THEN
        CREATE INDEX IF NOT EXISTS idx_clients_is_active ON clients(is_active);
    END IF;
END $$;

-- Processes indexes
DO $$ 
BEGIN
    IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'processes') THEN
        CREATE INDEX IF NOT EXISTS idx_processes_sequence_number ON processes(sequence_number);
        CREATE INDEX IF NOT EXISTS idx_processes_is_active ON processes(is_active);
    END IF;
END $$;
