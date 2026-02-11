-- =====================================================
-- Add Job Number Auto-Generation
-- =====================================================
-- This migration adds:
-- 1. job_number column (VARCHAR 20, UNIQUE)
-- 2. Function to generate job numbers (JOB-YYYY-###)
-- 3. Migrates existing jobs with generated numbers
-- =====================================================

-- Add job_number column (if not exists)
ALTER TABLE jobs 
ADD COLUMN IF NOT EXISTS job_number VARCHAR(20);

-- Create index on job_number for faster lookups
CREATE INDEX IF NOT EXISTS idx_jobs_job_number ON jobs(job_number);

-- Create function to generate job number
CREATE OR REPLACE FUNCTION generate_job_number()
RETURNS VARCHAR AS $$
DECLARE
  current_year INT := EXTRACT(YEAR FROM CURRENT_DATE);
  next_seq INT;
  job_num VARCHAR;
BEGIN
  -- Get the next sequence number for current year
  SELECT COALESCE(MAX(CAST(SUBSTRING(job_number FROM '-\d+$') AS INT)), 0) + 1
  INTO next_seq
  FROM jobs
  WHERE job_number LIKE 'JOB-' || current_year || '-%'
    AND job_number IS NOT NULL;
  
  -- Generate job number in format: JOB-YYYY-###
  job_num := 'JOB-' || current_year || '-' || LPAD(next_seq::TEXT, 3, '0');
  RETURN job_num;
END;
$$ LANGUAGE plpgsql;

-- Add comment for documentation
COMMENT ON FUNCTION generate_job_number() IS 'Generates a unique job number in format JOB-YYYY-###';

-- Migrate existing jobs: generate job numbers ONLY for jobs without one
DO $$
DECLARE
  job_rec RECORD;
  new_job_num VARCHAR;
  job_year INT;
  next_seq INT;
  attempt_count INT;
  max_attempts INT := 1000;
BEGIN
  -- Only process jobs that don't have a job_number
  FOR job_rec IN 
    SELECT id, created_at, job_number
    FROM jobs 
    WHERE job_number IS NULL OR job_number = '' OR TRIM(job_number) = ''
    ORDER BY created_at
  LOOP
    -- Double-check: Skip if job already has a valid job_number
    IF job_rec.job_number IS NOT NULL AND TRIM(job_rec.job_number) != '' THEN
      CONTINUE;
    END IF;
    
    -- Get year from job creation date
    job_year := EXTRACT(YEAR FROM job_rec.created_at);
    
    -- Find the next available sequence number for this year
    attempt_count := 0;
    LOOP
      -- Get the highest sequence number for this year (including existing ones)
      SELECT COALESCE(MAX(CAST(SUBSTRING(job_number FROM '-\d+$') AS INT)), 0) + 1
      INTO next_seq
      FROM jobs
      WHERE job_number LIKE 'JOB-' || job_year || '-%'
        AND job_number IS NOT NULL
        AND TRIM(job_number) != '';
      
      -- Generate job number
      new_job_num := 'JOB-' || job_year || '-' || LPAD(next_seq::TEXT, 3, '0');
      
      -- Check if this job number already exists
      IF NOT EXISTS (
        SELECT 1 FROM jobs 
        WHERE job_number = new_job_num
      ) THEN
        -- Job number is unique, update the job (only if it still doesn't have one)
        UPDATE jobs 
        SET job_number = new_job_num
        WHERE id = job_rec.id 
          AND (job_number IS NULL OR job_number = '' OR TRIM(job_number) = '');
        
        -- Exit if we successfully updated
        IF FOUND THEN
          EXIT; -- Exit the inner loop
        ELSE
          -- Job was updated by another process, skip it
          EXIT;
        END IF;
      END IF;
      
      -- If duplicate, increment and try again
      next_seq := next_seq + 1;
      attempt_count := attempt_count + 1;
      
      -- Safety check to prevent infinite loop
      IF attempt_count >= max_attempts THEN
        RAISE WARNING 'Could not generate unique job number for job % after % attempts. Skipping.', job_rec.id, max_attempts;
        EXIT; -- Exit inner loop and continue to next job
      END IF;
    END LOOP;
  END LOOP;
END $$;

-- Now add the UNIQUE constraint (after all jobs have numbers)
-- First, check if there are any duplicates and handle them
DO $$
DECLARE
  dup_count INT;
BEGIN
  -- Count duplicates
  SELECT COUNT(*) INTO dup_count
  FROM (
    SELECT job_number, COUNT(*) as cnt
    FROM jobs
    WHERE job_number IS NOT NULL
    GROUP BY job_number
    HAVING COUNT(*) > 1
  ) duplicates;
  
  IF dup_count > 0 THEN
    RAISE WARNING 'Found % duplicate job numbers. Please resolve duplicates before adding UNIQUE constraint.', dup_count;
  END IF;
END $$;

-- Add UNIQUE constraint only if no duplicates exist
DO $$
DECLARE
  constraint_exists BOOLEAN;
BEGIN
  -- Check if constraint already exists
  SELECT EXISTS (
    SELECT 1 
    FROM pg_constraint 
    WHERE conname = 'jobs_job_number_key'
  ) INTO constraint_exists;
  
  IF NOT constraint_exists THEN
    -- Only add constraint if no duplicates
    IF NOT EXISTS (
      SELECT 1 
      FROM (
        SELECT job_number, COUNT(*) as cnt
        FROM jobs
        WHERE job_number IS NOT NULL
        GROUP BY job_number
        HAVING COUNT(*) > 1
      ) duplicates
    ) THEN
      ALTER TABLE jobs ADD CONSTRAINT jobs_job_number_key UNIQUE (job_number);
    ELSE
      RAISE WARNING 'Cannot add UNIQUE constraint: duplicate job numbers exist. Please resolve duplicates first.';
    END IF;
  END IF;
END $$;

-- Add comment for documentation
COMMENT ON COLUMN jobs.job_number IS 'Auto-generated job number in format JOB-YYYY-### (e.g., JOB-2026-001)';
