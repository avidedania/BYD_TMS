-- Add hourly_rate column to employees table
-- Created: 2026-02-12
-- Purpose: Add hourly rate field for contributors/employees

-- Add hourly_rate column if it doesn't exist
ALTER TABLE employees 
ADD COLUMN IF NOT EXISTS hourly_rate DECIMAL(10, 2);

-- Add comment to the column
COMMENT ON COLUMN employees.hourly_rate IS 'Hourly rate in rupees per hour for the employee/contributor';
