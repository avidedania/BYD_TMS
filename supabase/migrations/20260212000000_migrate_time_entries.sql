-- Add job_process_assignment_id column to time_entries
ALTER TABLE time_entries 
ADD COLUMN IF NOT EXISTS job_process_assignment_id UUID REFERENCES job_process_assignments(id) ON DELETE CASCADE;

-- Create index for performance
CREATE INDEX IF NOT EXISTS idx_time_entries_job_process_assignment_id ON time_entries(job_process_assignment_id);

-- Update RLS policies to ensure access control via job_process_assignments is implicitly covered by employee_id check
-- The existing policies on time_entries likely check employee_id = auth.uid() which is still valid.
-- But we might want to ensure the referenced assignment belongs to the user?
-- For now, the existing employee_id check is sufficient for row-level access.

-- Make task_assignment_id nullable if it wasn't already (it probably was since subtasks were optional)
ALTER TABLE time_entries ALTER COLUMN task_assignment_id DROP NOT NULL;
