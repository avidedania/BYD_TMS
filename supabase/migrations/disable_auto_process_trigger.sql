-- Disable the auto-create job_processes trigger
-- We want admins to manually select which processes apply to each job

DROP TRIGGER IF EXISTS on_job_created ON jobs;
DROP FUNCTION IF EXISTS create_default_job_processes();
