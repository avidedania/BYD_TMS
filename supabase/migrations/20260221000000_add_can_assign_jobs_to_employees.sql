-- Allow selected employees to assign work (in addition to admins).
-- Admins can set this in the employee edit form.
ALTER TABLE employees
ADD COLUMN IF NOT EXISTS can_assign_jobs BOOLEAN DEFAULT false;

COMMENT ON COLUMN employees.can_assign_jobs IS 'When true, this employee can assign contributors to processes (like an admin).';
