-- =====================================================
-- Move Hourly Rate from Employees to Processes
-- =====================================================
-- This migration:
-- 1. Adds hourly_rate column to processes table
-- 2. Removes hourly_rate column from employees table
-- =====================================================

-- Add hourly_rate to processes table
ALTER TABLE processes 
ADD COLUMN IF NOT EXISTS hourly_rate DECIMAL(10, 2);

-- Add comment for documentation
COMMENT ON COLUMN processes.hourly_rate IS 'Hourly rate for this process (e.g., Design, Copywriting, Video Editing)';

-- Set default hourly rate for existing processes (if needed)
-- You may want to set specific rates per process after migration
UPDATE processes SET hourly_rate = 0 WHERE hourly_rate IS NULL;

-- Remove hourly_rate from employees table
-- Note: This will drop the column and all its data
-- Make sure to migrate any important data before running this
ALTER TABLE employees 
DROP COLUMN IF EXISTS hourly_rate;
