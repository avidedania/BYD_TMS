-- Ensure the auto-create job_processes trigger is disabled
-- This script is safe to run multiple times

-- Drop the trigger if it exists
DROP TRIGGER IF EXISTS on_job_created ON jobs;

-- Drop the function if it exists
DROP FUNCTION IF EXISTS create_default_job_processes();

-- Verify the trigger is gone
DO $$
BEGIN
    IF EXISTS (
        SELECT 1 FROM pg_trigger 
        WHERE tgname = 'on_job_created'
    ) THEN
        RAISE NOTICE 'WARNING: Trigger on_job_created still exists!';
    ELSE
        RAISE NOTICE 'SUCCESS: Trigger on_job_created has been removed.';
    END IF;
END $$;

-- Show current job_processes count per job for debugging
SELECT 
    j.job_number,
    j.job_name,
    COUNT(jp.id) as process_count
FROM jobs j
LEFT JOIN job_processes jp ON j.id = jp.job_id
GROUP BY j.id, j.job_number, j.job_name
ORDER BY j.created_at DESC
LIMIT 10;
