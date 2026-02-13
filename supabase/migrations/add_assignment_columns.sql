-- Add missing columns to job_process_assignments table
-- These columns are needed for tracking assignment progress, status, and priority

-- Add status column
ALTER TABLE job_process_assignments 
ADD COLUMN IF NOT EXISTS status VARCHAR(50) DEFAULT 'pending';

-- Add progress column (0-100 percentage)
ALTER TABLE job_process_assignments 
ADD COLUMN IF NOT EXISTS progress INTEGER DEFAULT 0;

-- Add description column
ALTER TABLE job_process_assignments 
ADD COLUMN IF NOT EXISTS description TEXT;

-- Add priority column
ALTER TABLE job_process_assignments 
ADD COLUMN IF NOT EXISTS priority VARCHAR(20) DEFAULT 'medium';

-- Verify the columns were added
SELECT column_name, data_type, column_default, is_nullable
FROM information_schema.columns 
WHERE table_name = 'job_process_assignments'
ORDER BY ordinal_position;
