-- =====================================================
-- Add Missing Fields to Tasks Table
-- =====================================================
-- This migration adds:
-- 1. priority field (low, medium, high)
-- 2. start_date field
-- 3. estimated_hours field
-- =====================================================

-- Add priority column with CHECK constraint
ALTER TABLE tasks 
ADD COLUMN IF NOT EXISTS priority VARCHAR(20) DEFAULT 'medium' 
CHECK (priority IN ('low', 'medium', 'high'));

-- Add start_date column
ALTER TABLE tasks 
ADD COLUMN IF NOT EXISTS start_date DATE;

-- Add estimated_hours column
ALTER TABLE tasks 
ADD COLUMN IF NOT EXISTS estimated_hours DECIMAL(10, 2);

-- Add comment for documentation
COMMENT ON COLUMN tasks.priority IS 'Task priority level: low, medium, or high';
COMMENT ON COLUMN tasks.start_date IS 'Task start date';
COMMENT ON COLUMN tasks.estimated_hours IS 'Estimated hours to complete the task';

-- Update existing tasks to have default priority if NULL
UPDATE tasks SET priority = 'medium' WHERE priority IS NULL;
