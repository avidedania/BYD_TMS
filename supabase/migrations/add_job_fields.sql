-- =====================================================
-- Add Missing Fields to Jobs Table
-- =====================================================
-- This migration adds:
-- 1. brand field (VARCHAR 100)
-- 2. medium field (VARCHAR 50)
-- 3. size field (VARCHAR 50)
-- 4. quantity field (INTEGER)
-- 5. priority field (VARCHAR 20, default 'medium')
-- =====================================================

-- Add brand column
ALTER TABLE jobs 
ADD COLUMN IF NOT EXISTS brand VARCHAR(100);

-- Add medium column
ALTER TABLE jobs 
ADD COLUMN IF NOT EXISTS medium VARCHAR(50);

-- Add size column
ALTER TABLE jobs 
ADD COLUMN IF NOT EXISTS size VARCHAR(50);

-- Add quantity column
ALTER TABLE jobs 
ADD COLUMN IF NOT EXISTS quantity INTEGER;

-- Add priority column with CHECK constraint
ALTER TABLE jobs 
ADD COLUMN IF NOT EXISTS priority VARCHAR(20) DEFAULT 'medium' 
CHECK (priority IN ('low', 'medium', 'high'));

-- Add comments for documentation
COMMENT ON COLUMN jobs.brand IS 'Brand name for the job';
COMMENT ON COLUMN jobs.medium IS 'Medium type (Social Media, Print, Web, Video, etc.)';
COMMENT ON COLUMN jobs.size IS 'Size specification (e.g., 1080x1920, A4, etc.)';
COMMENT ON COLUMN jobs.quantity IS 'Quantity of items (e.g., 50 pieces, 100 units)';
COMMENT ON COLUMN jobs.priority IS 'Job priority level: low, medium, or high';

-- Update existing jobs to have default priority if NULL
UPDATE jobs SET priority = 'medium' WHERE priority IS NULL;
