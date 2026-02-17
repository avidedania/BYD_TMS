-- Add pause/resume functionality to time_entries
ALTER TABLE time_entries 
ADD COLUMN IF NOT EXISTS paused_at TIMESTAMPTZ,
ADD COLUMN IF NOT EXISTS accumulated_duration_minutes INTEGER DEFAULT 0;

-- Add index for paused entries
CREATE INDEX IF NOT EXISTS idx_time_entries_paused_at ON time_entries(paused_at) WHERE paused_at IS NOT NULL;

-- Update the duration calculation function to account for accumulated time
CREATE OR REPLACE FUNCTION calculate_duration()
RETURNS TRIGGER AS $$
BEGIN
  IF NEW.end_time IS NOT NULL THEN
    -- If paused, use accumulated duration
    -- If running, calculate: accumulated + (end_time - start_time)
    IF NEW.paused_at IS NOT NULL THEN
      NEW.duration_minutes = NEW.accumulated_duration_minutes;
    ELSE
      -- Calculate time from start_time to end_time and add accumulated
      NEW.duration_minutes = COALESCE(NEW.accumulated_duration_minutes, 0) + 
        EXTRACT(EPOCH FROM (NEW.end_time - NEW.start_time)) / 60;
    END IF;
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;
