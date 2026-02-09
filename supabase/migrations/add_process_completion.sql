-- Add is_completed column to task_processes table
ALTER TABLE task_processes 
ADD COLUMN IF NOT EXISTS is_completed BOOLEAN DEFAULT FALSE;

-- Add index for performance
CREATE INDEX IF NOT EXISTS idx_task_processes_task_id ON task_processes(task_id);
