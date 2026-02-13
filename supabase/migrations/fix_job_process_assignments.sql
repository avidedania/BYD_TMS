-- =====================================================
-- FIX JOB_PROCESS_ASSIGNMENTS TABLE
-- =====================================================
-- This script will normalize the job_process_assignments table
-- to work with the application code.
-- =====================================================

-- Step 1: Check current table structure
SELECT column_name, data_type, column_default, is_nullable
FROM information_schema.columns 
WHERE table_name = 'job_process_assignments'
ORDER BY ordinal_position;

-- Step 2: Check existing constraints
SELECT con.conname AS constraint_name,
       con.contype AS constraint_type,
       pg_get_constraintdef(con.oid) AS constraint_definition
FROM pg_constraint con
JOIN pg_class rel ON rel.oid = con.conrelid
WHERE rel.relname = 'job_process_assignments';

-- =====================================================
-- OPTION A: If you want to drop and recreate the table (DESTRUCTIVE - loses data)
-- Uncomment the following block if you want a clean slate:
-- =====================================================
/*
DROP TABLE IF EXISTS job_process_assignments CASCADE;

CREATE TABLE job_process_assignments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  job_process_id UUID NOT NULL REFERENCES job_processes(id) ON DELETE CASCADE,
  contributor_id UUID NOT NULL REFERENCES employees(id) ON DELETE CASCADE,
  status VARCHAR(50) DEFAULT 'pending' CHECK (status IN ('pending', 'in_progress', 'completed', 'blocked')),
  progress INTEGER DEFAULT 0 CHECK (progress >= 0 AND progress <= 100),
  description TEXT,
  priority VARCHAR(20) DEFAULT 'medium' CHECK (priority IN ('low', 'medium', 'high')),
  start_date DATE,
  end_date DATE,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE(job_process_id, contributor_id)
);

ALTER TABLE job_process_assignments ENABLE ROW LEVEL SECURITY;
*/

-- =====================================================
-- OPTION B: Modify existing table (SAFE - preserves data)
-- Run these commands one at a time if needed
-- =====================================================

-- 2a. If you have employee_id instead of contributor_id, rename it
DO $$
BEGIN
    IF EXISTS (
        SELECT 1 FROM information_schema.columns 
        WHERE table_name = 'job_process_assignments' AND column_name = 'employee_id'
    ) AND NOT EXISTS (
        SELECT 1 FROM information_schema.columns 
        WHERE table_name = 'job_process_assignments' AND column_name = 'contributor_id'
    ) THEN
        ALTER TABLE job_process_assignments RENAME COLUMN employee_id TO contributor_id;
        RAISE NOTICE 'Renamed employee_id to contributor_id';
    END IF;
END $$;

-- 2b. Drop the assignment_type constraint and column if it exists
DO $$
BEGIN
    -- Drop constraint if exists
    IF EXISTS (
        SELECT 1 FROM pg_constraint WHERE conname = 'job_process_assignment_assignment_type_check'
    ) THEN
        ALTER TABLE job_process_assignments DROP CONSTRAINT job_process_assignment_assignment_type_check;
        RAISE NOTICE 'Dropped assignment_type check constraint';
    END IF;
    
    -- Drop column if exists
    IF EXISTS (
        SELECT 1 FROM information_schema.columns 
        WHERE table_name = 'job_process_assignments' AND column_name = 'assignment_type'
    ) THEN
        ALTER TABLE job_process_assignments DROP COLUMN assignment_type;
        RAISE NOTICE 'Dropped assignment_type column';
    END IF;
END $$;

-- 2c. Drop the position column if it exists (not needed)
DO $$
BEGIN
    IF EXISTS (
        SELECT 1 FROM information_schema.columns 
        WHERE table_name = 'job_process_assignments' AND column_name = 'position'
    ) THEN
        ALTER TABLE job_process_assignments DROP COLUMN position;
        RAISE NOTICE 'Dropped position column';
    END IF;
END $$;

-- 2d. Add status column if not exists
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.columns 
        WHERE table_name = 'job_process_assignments' AND column_name = 'status'
    ) THEN
        ALTER TABLE job_process_assignments 
        ADD COLUMN status VARCHAR(50) DEFAULT 'pending';
        
        ALTER TABLE job_process_assignments 
        ADD CONSTRAINT job_process_assignments_status_check 
        CHECK (status IN ('pending', 'in_progress', 'completed', 'blocked'));
        
        RAISE NOTICE 'Added status column';
    END IF;
END $$;

-- 2e. Add progress column if not exists
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.columns 
        WHERE table_name = 'job_process_assignments' AND column_name = 'progress'
    ) THEN
        ALTER TABLE job_process_assignments 
        ADD COLUMN progress INTEGER DEFAULT 0;
        
        ALTER TABLE job_process_assignments 
        ADD CONSTRAINT job_process_assignments_progress_check 
        CHECK (progress >= 0 AND progress <= 100);
        
        RAISE NOTICE 'Added progress column';
    END IF;
END $$;

-- 2f. Add description column if not exists
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.columns 
        WHERE table_name = 'job_process_assignments' AND column_name = 'description'
    ) THEN
        ALTER TABLE job_process_assignments ADD COLUMN description TEXT;
        RAISE NOTICE 'Added description column';
    END IF;
END $$;

-- 2g. Add priority column if not exists
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.columns 
        WHERE table_name = 'job_process_assignments' AND column_name = 'priority'
    ) THEN
        ALTER TABLE job_process_assignments 
        ADD COLUMN priority VARCHAR(20) DEFAULT 'medium';
        
        ALTER TABLE job_process_assignments 
        ADD CONSTRAINT job_process_assignments_priority_check 
        CHECK (priority IN ('low', 'medium', 'high'));
        
        RAISE NOTICE 'Added priority column';
    END IF;
END $$;

-- 2h. Add start_date column if not exists
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.columns 
        WHERE table_name = 'job_process_assignments' AND column_name = 'start_date'
    ) THEN
        ALTER TABLE job_process_assignments ADD COLUMN start_date DATE;
        RAISE NOTICE 'Added start_date column';
    END IF;
END $$;

-- 2i. Add end_date column if not exists
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.columns 
        WHERE table_name = 'job_process_assignments' AND column_name = 'end_date'
    ) THEN
        ALTER TABLE job_process_assignments ADD COLUMN end_date DATE;
        RAISE NOTICE 'Added end_date column';
    END IF;
END $$;

-- =====================================================
-- VERIFICATION: Show final table structure
-- =====================================================
SELECT column_name, data_type, column_default, is_nullable
FROM information_schema.columns 
WHERE table_name = 'job_process_assignments'
ORDER BY ordinal_position;

-- Show final constraints
SELECT con.conname AS constraint_name,
       pg_get_constraintdef(con.oid) AS constraint_definition
FROM pg_constraint con
JOIN pg_class rel ON rel.oid = con.conrelid
WHERE rel.relname = 'job_process_assignments';
