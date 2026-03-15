-- Per-job sequence number: for each job, process steps are numbered 1, 2, 3...
-- So "serial number" or step number starts from 1 for each job.

-- 1. Add column
ALTER TABLE job_processes
ADD COLUMN IF NOT EXISTS sequence_number INTEGER;

COMMENT ON COLUMN job_processes.sequence_number IS 'Step order within this job (1, 2, 3...). Resets per job.';

-- 2. Backfill: set 1, 2, 3... per job (order by linked process sequence, then created_at)
WITH ordered AS (
  SELECT
    jp.id,
    jp.job_id,
    ROW_NUMBER() OVER (PARTITION BY jp.job_id ORDER BY COALESCE(p.sequence_number, 999), jp.created_at, jp.id) AS rn
  FROM job_processes jp
  LEFT JOIN processes p ON p.id = jp.process_lookup_id OR p.id = jp.process_id
)
UPDATE job_processes jp
SET sequence_number = ordered.rn
FROM ordered
WHERE jp.id = ordered.id;

-- 3. Default for new rows (optional; app/API can set explicitly)
ALTER TABLE job_processes
ALTER COLUMN sequence_number SET DEFAULT 1;

-- 4. Ensure no NULLs remain
UPDATE job_processes SET sequence_number = 1 WHERE sequence_number IS NULL;
