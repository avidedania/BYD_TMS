-- MANUAL OPERATIONAL SCRIPT (DO NOT RUN AS MIGRATION)
-- This script is intentionally kept outside supabase/migrations because it is destructive.
-- Run only with explicit backup + approval in controlled maintenance windows.

-- =====================================================
-- FIX DUPLICATE PROCESSES - COMPLETE CLEANUP SCRIPT
-- =====================================================
-- Run this in Supabase SQL Editor
-- This script safely clears all related data and fixes duplicate processes
-- =====================================================

-- STEP 1: Clear all dependent tables in the correct order
-- (from most dependent to least dependent)

-- 1.1 Delete time entries (references job_process_assignments)
DELETE FROM time_entries WHERE job_process_assignment_id IS NOT NULL;

-- 1.2 Delete job process assignments (references job_processes)
DELETE FROM job_process_assignments;

-- 1.3 Delete tasks if they exist and reference job_processes
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'tasks') THEN
        -- First clear any foreign key references
        IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'tasks' AND column_name = 'process_id') THEN
            UPDATE tasks SET process_id = NULL;
        END IF;
    END IF;
END $$;

-- 1.4 Delete subtasks if they exist
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'subtasks') THEN
        DELETE FROM subtasks;
    END IF;
END $$;

-- 1.5 Delete tasks if they exist
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'tasks') THEN
        DELETE FROM tasks;
    END IF;
END $$;

-- 1.6 Delete job_processes (references processes)
DELETE FROM job_processes;

-- STEP 2: Now safely delete duplicate processes
DELETE FROM processes
WHERE id NOT IN (
    SELECT DISTINCT ON (name) id
    FROM processes
    ORDER BY name, created_at ASC
);

-- STEP 3: Fix sequence numbers to be 1-33
UPDATE processes SET sequence_number = 1 WHERE name = 'Initial Client Meeting';
UPDATE processes SET sequence_number = 2 WHERE name = 'Requirement Gathering';
UPDATE processes SET sequence_number = 3 WHERE name = 'Feasibility Study';
UPDATE processes SET sequence_number = 4 WHERE name = 'Proposal Creation';
UPDATE processes SET sequence_number = 5 WHERE name = 'Contract Signing';
UPDATE processes SET sequence_number = 6 WHERE name = 'Project Kickoff';
UPDATE processes SET sequence_number = 7 WHERE name = 'Design Planning';
UPDATE processes SET sequence_number = 8 WHERE name = 'Wireframing';
UPDATE processes SET sequence_number = 9 WHERE name = 'UI/UX Design';
UPDATE processes SET sequence_number = 10 WHERE name = 'Design Approval';
UPDATE processes SET sequence_number = 11 WHERE name = 'Database Design';
UPDATE processes SET sequence_number = 12 WHERE name = 'API Design';
UPDATE processes SET sequence_number = 13 WHERE name = 'Frontend Development';
UPDATE processes SET sequence_number = 14 WHERE name = 'Backend Development';
UPDATE processes SET sequence_number = 15 WHERE name = 'Integration';
UPDATE processes SET sequence_number = 16 WHERE name = 'Unit Testing';
UPDATE processes SET sequence_number = 17 WHERE name = 'Integration Testing';
UPDATE processes SET sequence_number = 18 WHERE name = 'User Acceptance Testing';
UPDATE processes SET sequence_number = 19 WHERE name = 'Bug Fixing';
UPDATE processes SET sequence_number = 20 WHERE name = 'Performance Optimization';
UPDATE processes SET sequence_number = 21 WHERE name = 'Security Audit';
UPDATE processes SET sequence_number = 22 WHERE name = 'Documentation';
UPDATE processes SET sequence_number = 23 WHERE name = 'Deployment Setup';
UPDATE processes SET sequence_number = 24 WHERE name = 'Data Migration';
UPDATE processes SET sequence_number = 25 WHERE name = 'Production Deployment';
UPDATE processes SET sequence_number = 26 WHERE name = 'Smoke Testing';
UPDATE processes SET sequence_number = 27 WHERE name = 'Training';
UPDATE processes SET sequence_number = 28 WHERE name = 'Handover';
UPDATE processes SET sequence_number = 29 WHERE name = 'Warranty Support';
UPDATE processes SET sequence_number = 30 WHERE name = 'Feedback Collection';
UPDATE processes SET sequence_number = 31 WHERE name = 'Project Closure';
UPDATE processes SET sequence_number = 32 WHERE name = 'Post-Implementation Review';
UPDATE processes SET sequence_number = 33 WHERE name = 'Maintenance Planning';

-- STEP 4: Verify the fix - should show 33 unique processes with sequence 1-33
SELECT sequence_number, name, id FROM processes ORDER BY sequence_number;

-- STEP 5: Show count to confirm
SELECT COUNT(*) as total_processes FROM processes;
