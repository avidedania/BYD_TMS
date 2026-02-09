-- Add time_entry_id to attachments table
ALTER TABLE attachments 
ADD COLUMN IF NOT EXISTS time_entry_id UUID REFERENCES time_entries(id) ON DELETE SET NULL;

CREATE INDEX IF NOT EXISTS idx_attachments_time_entry ON attachments(time_entry_id);

-- Update constraint to allow time_entry_id to be set even if task_id/job_id are set
-- actually the existing constraint was:
--   CONSTRAINT attachment_parent CHECK (
--     (task_id IS NOT NULL AND job_id IS NULL) OR
--     (task_id IS NULL AND job_id IS NOT NULL)
--   )
-- We need to loosen this because a time_entry attachment ALSO belongs to a task (via the time_entry -> task).
-- But for simplicity, we might want to just drop that constraint or update it.
-- Let's drop it for now to allow more flexibility, or modify it.

ALTER TABLE attachments DROP CONSTRAINT IF EXISTS attachment_parent;

-- Re-add constraint: At least one parent must be set?
-- Or just allow time_entry_id to be standalone?
-- Usually an attachment linked to a time_entry implicitly belongs to the task of that time entry.
-- Let's just drop the strict check for now to avoid issues, as we can rely on application logic.
