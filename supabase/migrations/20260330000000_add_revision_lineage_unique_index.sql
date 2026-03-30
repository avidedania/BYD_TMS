-- Ensure each revision lineage has unique revision numbers.
-- This prevents duplicate revision numbers under concurrent creation attempts.
create unique index if not exists job_processes_revision_lineage_number_unique
on public.job_processes (revision_of_job_process_id, revision_number)
where is_revision = true
  and revision_of_job_process_id is not null
  and revision_number is not null;
