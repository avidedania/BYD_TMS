-- Remove the auto-trigger that adds all processes to every job
-- This allows selective process assignment during job creation

DROP TRIGGER IF EXISTS on_job_created ON jobs;
DROP FUNCTION IF EXISTS create_default_job_processes();
