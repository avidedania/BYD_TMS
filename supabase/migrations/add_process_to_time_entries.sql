-- Add process_id to time_entries table
ALTER TABLE time_entries 
ADD COLUMN IF NOT EXISTS process_id UUID REFERENCES processes(id);

-- Create index for performance
CREATE INDEX IF NOT EXISTS idx_time_entries_process_id ON time_entries(process_id);

-- Update RLS policies if necessary (usually standard policies cover new columns)
