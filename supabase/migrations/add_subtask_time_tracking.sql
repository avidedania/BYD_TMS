-- Add subtask time tracking support
-- This allows tracking time at the subtask level

-- Add time tracking column to subtasks
ALTER TABLE subtasks 
ADD COLUMN IF NOT EXISTS total_time_minutes INTEGER DEFAULT 0;

-- Link time entries to subtasks
ALTER TABLE time_entries
ADD COLUMN IF NOT EXISTS subtask_id UUID REFERENCES subtasks(id);

-- Create index for performance
CREATE INDEX IF NOT EXISTS idx_time_entries_subtask_id ON time_entries(subtask_id);
