-- =====================================================
-- Scalability Performance Indexes
-- =====================================================
-- Adds critical indexes for 100-1000 user scale
-- Focuses on time_entries, job_process_assignments, and common query patterns
-- =====================================================

-- Job Process Assignments - Critical for time entry queries
DO $$ 
BEGIN
    IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'job_process_assignments') THEN
        -- Index for finding assignments by contributor
        CREATE INDEX IF NOT EXISTS idx_job_process_assignments_contributor_id 
            ON job_process_assignments(contributor_id);
        
        -- Index for finding assignments by job_process
        CREATE INDEX IF NOT EXISTS idx_job_process_assignments_job_process_id 
            ON job_process_assignments(job_process_id);
        
        -- Composite index for common lookup pattern (contributor + process)
        CREATE INDEX IF NOT EXISTS idx_job_process_assignments_contributor_process 
            ON job_process_assignments(contributor_id, job_process_id);
        
        -- Index for status filtering
        CREATE INDEX IF NOT EXISTS idx_job_process_assignments_status 
            ON job_process_assignments(status) WHERE status IS NOT NULL;
        
        -- Index for created_at ordering
        CREATE INDEX IF NOT EXISTS idx_job_process_assignments_created_at 
            ON job_process_assignments(created_at DESC);
    END IF;
END $$;

-- Time Entries - Critical performance indexes
DO $$ 
BEGIN
    IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'time_entries') THEN
        -- Index for job_process_assignment_id (most common filter)
        CREATE INDEX IF NOT EXISTS idx_time_entries_assignment_id 
            ON time_entries(job_process_assignment_id) WHERE job_process_assignment_id IS NOT NULL;
        
        -- Composite index for employee + date range queries
        CREATE INDEX IF NOT EXISTS idx_time_entries_employee_start_time 
            ON time_entries(employee_id, start_time DESC);
        
        -- Index for active entries (end_time IS NULL)
        CREATE INDEX IF NOT EXISTS idx_time_entries_active 
            ON time_entries(employee_id, start_time DESC) WHERE end_time IS NULL;
        
        -- Composite index for date range queries
        CREATE INDEX IF NOT EXISTS idx_time_entries_date_range 
            ON time_entries(start_time DESC, end_time) WHERE start_time IS NOT NULL;
        
        -- Index for filtering by assignment and date
        CREATE INDEX IF NOT EXISTS idx_time_entries_assignment_date 
            ON time_entries(job_process_assignment_id, start_time DESC) 
            WHERE job_process_assignment_id IS NOT NULL;
    END IF;
END $$;

-- Job Processes - For efficient joins
DO $$ 
BEGIN
    IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'job_processes') THEN
        -- Ensure job_id index exists (may already exist)
        CREATE INDEX IF NOT EXISTS idx_job_processes_job_id 
            ON job_processes(job_processes.job_id);
        
        -- Index for process_id lookups
        CREATE INDEX IF NOT EXISTS idx_job_processes_process_id 
            ON job_processes(process_id) WHERE process_id IS NOT NULL;
        
        -- Composite index for job + process queries
        CREATE INDEX IF NOT EXISTS idx_job_processes_job_process 
            ON job_processes(job_id, process_id) WHERE process_id IS NOT NULL;
        
        -- Index for status filtering
        CREATE INDEX IF NOT EXISTS idx_job_processes_status 
            ON job_processes(status) WHERE status IS NOT NULL;
    END IF;
END $$;

-- Jobs - Additional indexes for filtering
DO $$ 
BEGIN
    IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'jobs') THEN
        -- Composite index for client + status queries
        CREATE INDEX IF NOT EXISTS idx_jobs_client_status 
            ON jobs(client_id, status) WHERE client_id IS NOT NULL;
        
        -- Index for job_number lookups (already exists but ensure it's there)
        CREATE INDEX IF NOT EXISTS idx_jobs_job_number_lookup 
            ON jobs(job_number) WHERE job_number IS NOT NULL;
        
        -- Composite index for date range queries
        CREATE INDEX IF NOT EXISTS idx_jobs_dates 
            ON jobs(start_date, end_date) WHERE start_date IS NOT NULL OR end_date IS NOT NULL;
    END IF;
END $$;

-- Comments - For efficient job/process comment queries
DO $$ 
BEGIN
    IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'comments') THEN
        -- Index for job_process_id lookups
        CREATE INDEX IF NOT EXISTS idx_comments_job_process_id 
            ON comments(job_process_id) WHERE job_process_id IS NOT NULL;
        
        -- Composite index for process + date ordering
        CREATE INDEX IF NOT EXISTS idx_comments_process_created 
            ON comments(job_process_id, created_at DESC) WHERE job_process_id IS NOT NULL;
    END IF;
END $$;

-- Attachments - For efficient file queries
DO $$ 
BEGIN
    IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'attachments') THEN
        -- Index for job_process_id lookups
        CREATE INDEX IF NOT EXISTS idx_attachments_job_process_id 
            ON attachments(job_process_id) WHERE job_process_id IS NOT NULL;
        
        -- Composite index for process + date ordering
        CREATE INDEX IF NOT EXISTS idx_attachments_process_created 
            ON attachments(job_process_id, created_at DESC) WHERE job_process_id IS NOT NULL;
    END IF;
END $$;

-- Employees - For user lookups
DO $$ 
BEGIN
    IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'employees') THEN
        -- Index for email lookups (if email column exists)
        IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'employees' AND column_name = 'email') THEN
            CREATE INDEX IF NOT EXISTS idx_employees_email 
                ON employees(email) WHERE email IS NOT NULL;
        END IF;
        
        -- Composite index for active employees
        CREATE INDEX IF NOT EXISTS idx_employees_active 
            ON employees(is_active, id) WHERE is_active = true;
    END IF;
END $$;

-- Clients - For client lookups
DO $$ 
BEGIN
    IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'clients') THEN
        -- Index for email lookups (if email column exists)
        IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'clients' AND column_name = 'email') THEN
            CREATE INDEX IF NOT EXISTS idx_clients_email 
                ON clients(email) WHERE email IS NOT NULL;
        END IF;
        
        -- Composite index for active clients
        CREATE INDEX IF NOT EXISTS idx_clients_active 
            ON clients(is_active, id) WHERE is_active = true;
    END IF;
END $$;

-- Analyze tables to update statistics
DO $$ 
BEGIN
    IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'time_entries') THEN
        ANALYZE time_entries;
    END IF;
    IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'job_process_assignments') THEN
        ANALYZE job_process_assignments;
    END IF;
    IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'job_processes') THEN
        ANALYZE job_processes;
    END IF;
    IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'jobs') THEN
        ANALYZE jobs;
    END IF;
END $$;
