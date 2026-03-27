-- Allow job numbers to repeat across clients.
-- Existing app logic now generates sequence per client, so uniqueness must be (client_id, job_number).

ALTER TABLE jobs
DROP CONSTRAINT IF EXISTS jobs_job_number_key;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_constraint
    WHERE conname = 'jobs_client_job_number_key'
  ) THEN
    ALTER TABLE jobs
    ADD CONSTRAINT jobs_client_job_number_key UNIQUE (client_id, job_number);
  END IF;
END $$;
