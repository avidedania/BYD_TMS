-- Update job_processes status to support review workflow
ALTER TABLE job_processes
DROP CONSTRAINT IF EXISTS job_processes_status_check;

ALTER TABLE job_processes
ADD CONSTRAINT job_processes_status_check 
CHECK (status IN (
    'pending', 
    'in_progress', 
    'completed', 
    'submitted_to_admin', 
    'submitted_to_client', 
    'approved', 
    'revision_requested'
));

-- Add job_process_id to comments table to link comments to a process
ALTER TABLE comments
ADD COLUMN IF NOT EXISTS job_process_id UUID REFERENCES job_processes(id) ON DELETE CASCADE;

-- Create index for performance
CREATE INDEX IF NOT EXISTS idx_comments_job_process_id ON comments(job_process_id);
