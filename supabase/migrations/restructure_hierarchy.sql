-- 1. Create job_processes table
-- This represents the "instance" of a process for a specific job
CREATE TABLE IF NOT EXISTS job_processes (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    job_id UUID REFERENCES jobs(id) ON DELETE CASCADE NOT NULL,
    process_lookup_id UUID REFERENCES processes(id) ON DELETE RESTRICT NOT NULL,
    status TEXT CHECK (status IN ('pending', 'in_progress', 'completed')) DEFAULT 'pending',
    created_at TIMESTAMPTZ DEFAULT now(),
    updated_at TIMESTAMPTZ DEFAULT now(),
    UNIQUE(job_id, process_lookup_id)
);

-- 2. Function to automatically create job_processes for a job
CREATE OR REPLACE FUNCTION create_default_job_processes()
RETURNS TRIGGER AS $$
BEGIN
    INSERT INTO job_processes (job_id, process_lookup_id)
    SELECT NEW.id, p.id
    FROM processes p
    WHERE p.is_active = true;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- 3. Trigger to create processes when a job is created
DROP TRIGGER IF EXISTS on_job_created ON jobs;
CREATE TRIGGER on_job_created
AFTER INSERT ON jobs
FOR EACH ROW
EXECUTE FUNCTION create_default_job_processes();

-- 4. Backfill job_processes for existing jobs
INSERT INTO job_processes (job_id, process_lookup_id)
SELECT j.id, p.id
FROM jobs j
CROSS JOIN processes p
WHERE p.is_active = true
ON CONFLICT (job_id, process_lookup_id) DO NOTHING;

-- 5. Add process_id to tasks table
ALTER TABLE tasks 
ADD COLUMN IF NOT EXISTS process_id UUID REFERENCES job_processes(id);

-- 6. Migrate existing tasks
-- logic: Find the first process associated with the task via task_processes
-- and link it to the corresponding job_process.
DO $$
DECLARE
    t_record RECORD;
    jp_id UUID;
BEGIN
    FOR t_record IN 
        SELECT t.id, t.job_id, tp.process_id as lookup_id
        FROM tasks t
        JOIN task_processes tp ON t.id = tp.task_id
        -- Pick the one with the lowest sequence order if multiple exist
        ORDER BY tp.sequence_order ASC
    LOOP
        -- Find the matching job_process
        SELECT id INTO jp_id
        FROM job_processes
        WHERE job_id = t_record.job_id AND process_lookup_id = t_record.lookup_id
        LIMIT 1;

        -- Update the task
        IF jp_id IS NOT NULL THEN
            UPDATE tasks SET process_id = jp_id WHERE id = t_record.id;
        END IF;
    END LOOP;
END $$;

-- Optional: If any tasks still have NULL process_id, assign them to the first process of the job
-- Or leave them null if we want to force manual assignment.
-- Let's auto-assign to the first process (Project Initiation) to capture stragglers.

DO $$
DECLARE
    t_record RECORD;
    first_jp_id UUID;
BEGIN
    FOR t_record IN SELECT * FROM tasks WHERE process_id IS NULL LOOP
        -- Get the 'Project Initiation' process or the first available one for this job
        SELECT jp.id INTO first_jp_id
        FROM job_processes jp
        JOIN processes p ON jp.process_lookup_id = p.id
        WHERE jp.job_id = t_record.job_id
        ORDER BY p.sequence_number ASC
        LIMIT 1;

        IF first_jp_id IS NOT NULL THEN
            UPDATE tasks SET process_id = first_jp_id WHERE id = t_record.id;
        END IF;
    END LOOP;
END $$;
