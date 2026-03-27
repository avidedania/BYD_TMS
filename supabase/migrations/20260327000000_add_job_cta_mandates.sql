-- Optional call-to-action and mandate text for jobs (create/edit job details step)
ALTER TABLE jobs ADD COLUMN IF NOT EXISTS cta TEXT;
ALTER TABLE jobs ADD COLUMN IF NOT EXISTS mandates TEXT;

COMMENT ON COLUMN jobs.cta IS 'Optional call-to-action text for the job';
COMMENT ON COLUMN jobs.mandates IS 'Optional mandate text for the job';
