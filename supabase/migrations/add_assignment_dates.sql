-- Add start_date, end_date, and description to job_process_assignments table
ALTER TABLE job_process_assignments
ADD COLUMN IF NOT EXISTS start_date DATE,
ADD COLUMN IF NOT EXISTS end_date DATE,
ADD COLUMN IF NOT EXISTS description TEXT;
