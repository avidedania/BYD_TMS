-- Fix job_processes table column name inconsistency
-- The code uses process_lookup_id but schema.sql defined process_id
-- This migration ensures the correct column exists

-- Step 1: Check current state and add the correct column if needed
DO $$
BEGIN
    -- Check if process_lookup_id exists
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.columns 
        WHERE table_name = 'job_processes' AND column_name = 'process_lookup_id'
    ) THEN
        -- Check if process_id exists
        IF EXISTS (
            SELECT 1 FROM information_schema.columns 
            WHERE table_name = 'job_processes' AND column_name = 'process_id'
        ) THEN
            -- Rename process_id to process_lookup_id
            ALTER TABLE job_processes RENAME COLUMN process_id TO process_lookup_id;
            RAISE NOTICE 'Renamed process_id to process_lookup_id';
        ELSE
            -- Neither exists, create process_lookup_id
            ALTER TABLE job_processes 
            ADD COLUMN process_lookup_id UUID REFERENCES processes(id) ON DELETE CASCADE;
            RAISE NOTICE 'Created process_lookup_id column';
        END IF;
    ELSE
        RAISE NOTICE 'process_lookup_id column already exists';
    END IF;
END $$;

-- Step 2: Ensure the unique constraint uses the correct column name
DO $$
BEGIN
    -- Drop old constraint if it exists
    IF EXISTS (
        SELECT 1 FROM pg_constraint 
        WHERE conname = 'job_processes_job_id_process_id_key'
    ) THEN
        ALTER TABLE job_processes DROP CONSTRAINT job_processes_job_id_process_id_key;
        RAISE NOTICE 'Dropped old unique constraint';
    END IF;
    
    -- Create new constraint if it doesn't exist
    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint 
        WHERE conname = 'job_processes_job_id_process_lookup_id_key'
    ) THEN
        ALTER TABLE job_processes ADD CONSTRAINT job_processes_job_id_process_lookup_id_key 
        UNIQUE (job_id, process_lookup_id);
        RAISE NOTICE 'Created new unique constraint';
    ELSE
        RAISE NOTICE 'Unique constraint already exists';
    END IF;
END $$;

-- Step 3: Show current table structure
SELECT column_name, data_type, is_nullable
FROM information_schema.columns 
WHERE table_name = 'job_processes'
ORDER BY ordinal_position;

-- Step 4: Show constraints
SELECT conname, contype 
FROM pg_constraint 
WHERE conrelid = 'job_processes'::regclass;
