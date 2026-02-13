-- Add revision support to job_processes: same process in same job can appear multiple times as revisions
-- 1. Add columns
ALTER TABLE job_processes
  ADD COLUMN IF NOT EXISTS is_revision BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS revision_of_job_process_id UUID REFERENCES job_processes(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS revision_number INTEGER;

COMMENT ON COLUMN job_processes.is_revision IS 'True if this row is a revision of an existing process in the job';
COMMENT ON COLUMN job_processes.revision_of_job_process_id IS 'The original job_process this revision is for; NULL for non-revisions';
COMMENT ON COLUMN job_processes.revision_number IS '1, 2, 3... for first, second, third revision; NULL for non-revisions';

-- 2. Drop existing unique constraint so we can have multiple rows per (job_id, process) when is_revision = true
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_constraint WHERE conrelid = 'job_processes'::regclass AND conname = 'job_processes_job_id_process_lookup_id_key') THEN
    ALTER TABLE job_processes DROP CONSTRAINT job_processes_job_id_process_lookup_id_key;
    RAISE NOTICE 'Dropped job_processes_job_id_process_lookup_id_key';
  END IF;
  IF EXISTS (SELECT 1 FROM pg_constraint WHERE conrelid = 'job_processes'::regclass AND conname = 'job_processes_job_id_process_id_key') THEN
    ALTER TABLE job_processes DROP CONSTRAINT job_processes_job_id_process_id_key;
    RAISE NOTICE 'Dropped job_processes_job_id_process_id_key';
  END IF;
END $$;

-- 3. Partial unique index: only one non-revision per (job_id, process)
--    Revisions (is_revision = true) can have multiple rows per job+process
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'job_processes' AND column_name = 'process_lookup_id') THEN
    CREATE UNIQUE INDEX IF NOT EXISTS idx_job_processes_one_non_revision_per_job_process
      ON job_processes (job_id, process_lookup_id)
      WHERE (is_revision = false);
  ELSIF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'job_processes' AND column_name = 'process_id') THEN
    CREATE UNIQUE INDEX IF NOT EXISTS idx_job_processes_one_non_revision_per_job_process
      ON job_processes (job_id, process_id)
      WHERE (is_revision = false);
  END IF;
END $$;

-- 4. Index for "list revisions of this process"
CREATE INDEX IF NOT EXISTS idx_job_processes_revision_of
  ON job_processes (revision_of_job_process_id)
  WHERE (revision_of_job_process_id IS NOT NULL);
