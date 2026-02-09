-- Ensure time_entries has process_id
ALTER TABLE time_entries 
ADD COLUMN IF NOT EXISTS process_id UUID REFERENCES processes(id);

CREATE INDEX IF NOT EXISTS idx_time_entries_process_id ON time_entries(process_id);

-- Ensure task_processes has is_completed
ALTER TABLE task_processes 
ADD COLUMN IF NOT EXISTS is_completed BOOLEAN DEFAULT FALSE;

CREATE INDEX IF NOT EXISTS idx_task_processes_is_completed ON task_processes(is_completed);

-- Ensure task_processes has sequence_order if it was missing (it caused issues earlier)
ALTER TABLE task_processes
ADD COLUMN IF NOT EXISTS sequence_order INTEGER DEFAULT 1;
