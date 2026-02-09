-- Advanced Search & Filters Migration (CORRECTED)
-- Created: 2026-02-07
-- Purpose: Add full-text search indexes and search optimization
-- 
-- SCHEMA ANALYSIS:
-- tasks: id, job_id, task_name, description, status, due_date, created_by, created_at, updated_at
-- jobs: id, client_id, job_name, description, status, start_date, end_date, created_by, created_at, updated_at
-- clients: id, email, full_name, company_name, phone, address, is_active, created_at, updated_at
-- task_assignments: id, task_id, assigned_to, status, assigned_at, started_at, completed_at, notes

-- Enable pg_trgm extension for fuzzy search
CREATE EXTENSION IF NOT EXISTS pg_trgm;

-- Full-text search indexes for tasks
CREATE INDEX IF NOT EXISTS idx_tasks_search 
ON tasks USING gin(to_tsvector('english', 
    COALESCE(task_name, '') || ' ' || 
    COALESCE(description, '')
));

-- Trigram indexes for fuzzy search on tasks
CREATE INDEX IF NOT EXISTS idx_tasks_name_trgm ON tasks USING gin(task_name gin_trgm_ops);
CREATE INDEX IF NOT EXISTS idx_tasks_desc_trgm ON tasks USING gin(description gin_trgm_ops);

-- Full-text search indexes for jobs
CREATE INDEX IF NOT EXISTS idx_jobs_search 
ON jobs USING gin(to_tsvector('english', 
    COALESCE(job_name, '') || ' ' || 
    COALESCE(description, '')
));

-- Trigram indexes for fuzzy search on jobs
CREATE INDEX IF NOT EXISTS idx_jobs_name_trgm ON jobs USING gin(job_name gin_trgm_ops);
CREATE INDEX IF NOT EXISTS idx_jobs_desc_trgm ON jobs USING gin(description gin_trgm_ops);

-- Full-text search indexes for clients
CREATE INDEX IF NOT EXISTS idx_clients_search 
ON clients USING gin(to_tsvector('english', 
    COALESCE(full_name, '') || ' ' || 
    COALESCE(email, '') || ' ' || 
    COALESCE(company_name, '')
));

-- Trigram indexes for fuzzy search on clients
CREATE INDEX IF NOT EXISTS idx_clients_name_trgm ON clients USING gin(full_name gin_trgm_ops);
CREATE INDEX IF NOT EXISTS idx_clients_email_trgm ON clients USING gin(email gin_trgm_ops);
CREATE INDEX IF NOT EXISTS idx_clients_company_trgm ON clients USING gin(company_name gin_trgm_ops);

-- Performance indexes for tasks filtering
CREATE INDEX IF NOT EXISTS idx_tasks_status_created ON tasks(status, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_tasks_due_date ON tasks(due_date);
CREATE INDEX IF NOT EXISTS idx_tasks_job_status ON tasks(job_id, status);
CREATE INDEX IF NOT EXISTS idx_tasks_job_id ON tasks(job_id);

-- Performance indexes for jobs filtering
CREATE INDEX IF NOT EXISTS idx_jobs_status_created ON jobs(status, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_jobs_client_status ON jobs(client_id, status);
CREATE INDEX IF NOT EXISTS idx_jobs_client_id ON jobs(client_id);
CREATE INDEX IF NOT EXISTS idx_jobs_dates ON jobs(start_date, end_date);

-- Performance indexes for task_assignments
CREATE INDEX IF NOT EXISTS idx_task_assignments_task_id ON task_assignments(task_id);
CREATE INDEX IF NOT EXISTS idx_task_assignments_assigned_to ON task_assignments(assigned_to);
CREATE INDEX IF NOT EXISTS idx_task_assignments_task_assigned ON task_assignments(task_id, assigned_to);

-- Comments
COMMENT ON INDEX idx_tasks_search IS 'Full-text search index for tasks';
COMMENT ON INDEX idx_jobs_search IS 'Full-text search index for jobs';
COMMENT ON INDEX idx_clients_search IS 'Full-text search index for clients';
