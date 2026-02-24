-- Add assigned_by to track who assigned the process (admin or contributor)
-- assigned_by stores the auth user id; resolve to name via admins or employees when displaying
ALTER TABLE job_process_assignments
ADD COLUMN IF NOT EXISTS assigned_by UUID;

COMMENT ON COLUMN job_process_assignments.assigned_by IS 'User id (auth) of who created this assignment; resolve to name via admins or employees.';
