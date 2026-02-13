-- Migration: Process-Based Workflow Transition (2024-02-12)

-- 1. CLEANUP OLD TABLES
-- Drop task-related tables (cascade ensures dependencies like task_assignments/task_processes are dropped)
DROP TABLE IF EXISTS task_assignments CASCADE;
DROP TABLE IF EXISTS task_processes CASCADE; -- This was the junction table for tasks->processes
DROP TABLE IF EXISTS tasks CASCADE;

-- 2. ENSURE JOB PROCESSES TABLE EXISTS & UPDATE IT
-- Although job_processes might exist (as hinted by code usage), we ensure it's fully defined with new fields.
-- We use CREATE TABLE IF NOT EXISTS and then ALTER ensures columns are present.

CREATE TABLE IF NOT EXISTS job_processes (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    job_id UUID NOT NULL REFERENCES jobs(id) ON DELETE CASCADE,
    process_lookup_id UUID REFERENCES processes(id) ON DELETE CASCADE, -- Keeping existing column name if present
    process_id UUID REFERENCES processes(id) ON DELETE CASCADE, -- Standardizing to process_id
    status VARCHAR(50) DEFAULT 'pending',
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Note: Code used `process_lookup_id`. If `process_id` doesn't exist, we might need to migrate data or just use `process_id` going forward.
-- For safety in this script, we'll try to ensure `process_id` is the standard column.
-- If `process_lookup_id` exists and has data, we copy it to `process_id`.

DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'job_processes' AND column_name = 'process_lookup_id') THEN
        UPDATE job_processes SET process_id = process_lookup_id WHERE process_id IS NULL;
    END IF;
END $$;

ALTER TABLE job_processes 
    ADD COLUMN IF NOT EXISTS process_id UUID REFERENCES processes(id) ON DELETE CASCADE,
    ADD COLUMN IF NOT EXISTS status VARCHAR(50) DEFAULT 'pending' CHECK (status IN ('pending', 'in_progress', 'completed', 'blocked')),
    ADD COLUMN IF NOT EXISTS priority VARCHAR(20) DEFAULT 'medium' CHECK (priority IN ('low', 'medium', 'high')),
    ADD COLUMN IF NOT EXISTS start_date DATE,
    ADD COLUMN IF NOT EXISTS due_date DATE,
    ADD COLUMN IF NOT EXISTS description TEXT;

-- 3. CREATE JOB PROCESS ASSIGNMENTS TABLE
CREATE TABLE IF NOT EXISTS job_process_assignments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  job_process_id UUID NOT NULL REFERENCES job_processes(id) ON DELETE CASCADE,
  contributor_id UUID NOT NULL REFERENCES employees(id) ON DELETE CASCADE,
  status VARCHAR(50) DEFAULT 'pending' CHECK (status IN ('pending', 'in_progress', 'completed', 'blocked')),
  progress INTEGER DEFAULT 0 CHECK (progress >= 0 AND progress <= 100),
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE(job_process_id, contributor_id)
);

-- 4. RLS POLICIES FOR NEW TABLE
ALTER TABLE job_process_assignments ENABLE ROW LEVEL SECURITY;

-- Admins can view all
CREATE POLICY "Admins can view all job process assignments"
  ON job_process_assignments FOR SELECT
  TO authenticated
  USING (EXISTS (SELECT 1 FROM admins WHERE id = auth.uid()));

-- Contributors can view their own
CREATE POLICY "Contributors can view their own assignments"
  ON job_process_assignments FOR SELECT
  TO authenticated
  USING (contributor_id = auth.uid());

-- Clients can view assignments for their jobs
CREATE POLICY "Clients can view assignments for their jobs"
  ON job_process_assignments FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM job_processes jp
      JOIN jobs j ON jp.job_id = j.id
      WHERE jp.id = job_process_assignments.job_process_id
      AND j.client_id = auth.uid()
    )
  );

-- Admins can manage assignments
CREATE POLICY "Admins can insert assignments"
  ON job_process_assignments FOR INSERT
  TO authenticated
  WITH CHECK (EXISTS (SELECT 1 FROM admins WHERE id = auth.uid()));

CREATE POLICY "Admins can update assignments"
  ON job_process_assignments FOR UPDATE
  TO authenticated
  USING (EXISTS (SELECT 1 FROM admins WHERE id = auth.uid()));

CREATE POLICY "Admins can delete assignments"
  ON job_process_assignments FOR DELETE
  TO authenticated
  USING (EXISTS (SELECT 1 FROM admins WHERE id = auth.uid()));

-- Contributors assigned can update their own progress
CREATE POLICY "Contributors can update their own progress"
  ON job_process_assignments FOR UPDATE
  TO authenticated
  USING (contributor_id = auth.uid());

-- 5. RLS POLICIES FOR JOB PROCESSES
-- Make sure contributors can view job_processes they are assigned to
CREATE POLICY "Contributors can view assigned job processes"
  ON job_processes FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM job_process_assignments jpa 
      WHERE jpa.job_process_id = job_processes.id 
      AND jpa.contributor_id = auth.uid()
    )
  );
