-- =====================================================
-- CLEANUP SCRIPT - Run this BEFORE schema.sql
-- =====================================================
-- This script drops all existing tables and policies
-- to allow a clean installation of the new schema
-- =====================================================

-- Drop all policies first
DROP POLICY IF EXISTS "Admins can view all admins" ON admins;
DROP POLICY IF EXISTS "Admins can insert admins" ON admins;
DROP POLICY IF EXISTS "Admins can update admins" ON admins;
DROP POLICY IF EXISTS "Admins can delete admins" ON admins;

DROP POLICY IF EXISTS "Employees can view their own profile" ON employees;
DROP POLICY IF EXISTS "Admins can view all employees" ON employees;
DROP POLICY IF EXISTS "Admins can insert employees" ON employees;
DROP POLICY IF EXISTS "Admins can update employees" ON employees;
DROP POLICY IF EXISTS "Employees can update their own profile" ON employees;
DROP POLICY IF EXISTS "Admins can delete employees" ON employees;

DROP POLICY IF EXISTS "Clients can view their own profile" ON clients;
DROP POLICY IF EXISTS "Admins can view all clients" ON clients;
DROP POLICY IF EXISTS "Admins can insert clients" ON clients;
DROP POLICY IF EXISTS "Admins can update clients" ON clients;
DROP POLICY IF EXISTS "Clients can update their own profile" ON clients;
DROP POLICY IF EXISTS "Admins can delete clients" ON clients;

DROP POLICY IF EXISTS "Admins and employees can view processes" ON processes;
DROP POLICY IF EXISTS "Admins can insert processes" ON processes;
DROP POLICY IF EXISTS "Admins can update processes" ON processes;
DROP POLICY IF EXISTS "Admins can delete processes" ON processes;
DROP POLICY IF EXISTS "Anyone can view active processes" ON processes;

DROP POLICY IF EXISTS "Admins can view all jobs" ON jobs;
DROP POLICY IF EXISTS "Employees can view all jobs" ON jobs;
DROP POLICY IF EXISTS "Clients can view their own jobs" ON jobs;
DROP POLICY IF EXISTS "Admins can insert jobs" ON jobs;
DROP POLICY IF EXISTS "Admins can update jobs" ON jobs;
DROP POLICY IF EXISTS "Admins can delete jobs" ON jobs;
DROP POLICY IF EXISTS "Admins and managers can insert jobs" ON jobs;
DROP POLICY IF EXISTS "Admins and managers can update jobs" ON jobs;
DROP POLICY IF EXISTS "Anyone can view jobs" ON jobs;

DROP POLICY IF EXISTS "Admins can view all tasks" ON tasks;
DROP POLICY IF EXISTS "Employees can view all tasks" ON tasks;
DROP POLICY IF EXISTS "Clients can view tasks for their jobs" ON tasks;
DROP POLICY IF EXISTS "Admins can insert tasks" ON tasks;
DROP POLICY IF EXISTS "Admins can update tasks" ON tasks;
DROP POLICY IF EXISTS "Admins can delete tasks" ON tasks;
DROP POLICY IF EXISTS "Admins and managers can insert tasks" ON tasks;
DROP POLICY IF EXISTS "Admins and managers can update tasks" ON tasks;
DROP POLICY IF EXISTS "Admins and managers can delete tasks" ON tasks;
DROP POLICY IF EXISTS "Anyone can view tasks" ON tasks;

DROP POLICY IF EXISTS "Admins and employees can view task processes" ON task_processes;
DROP POLICY IF EXISTS "Clients can view task processes for their jobs" ON task_processes;
DROP POLICY IF EXISTS "Admins can insert task processes" ON task_processes;
DROP POLICY IF EXISTS "Admins can delete task processes" ON task_processes;
DROP POLICY IF EXISTS "Admins and managers can insert task processes" ON task_processes;
DROP POLICY IF EXISTS "Admins and managers can delete task processes" ON task_processes;
DROP POLICY IF EXISTS "Anyone can view task processes" ON task_processes;

DROP POLICY IF EXISTS "Employees can view their own assignments" ON task_assignments;
DROP POLICY IF EXISTS "Admins can view all assignments" ON task_assignments;
DROP POLICY IF EXISTS "Clients can view assignments for their jobs" ON task_assignments;
DROP POLICY IF EXISTS "Admins can insert assignments" ON task_assignments;
DROP POLICY IF EXISTS "Admins can update assignments" ON task_assignments;
DROP POLICY IF EXISTS "Employees can update their own assignment status" ON task_assignments;
DROP POLICY IF EXISTS "Admins can delete assignments" ON task_assignments;
DROP POLICY IF EXISTS "Admins and managers can view all assignments" ON task_assignments;
DROP POLICY IF EXISTS "Admins and managers can insert assignments" ON task_assignments;
DROP POLICY IF EXISTS "Admins and managers can update assignments" ON task_assignments;
DROP POLICY IF EXISTS "Admins and managers can delete assignments" ON task_assignments;
DROP POLICY IF EXISTS "Users can view their own assignments" ON task_assignments;
DROP POLICY IF EXISTS "Users can update their own assignment status" ON task_assignments;

DROP POLICY IF EXISTS "Admins can view audit logs" ON audit_logs;

DROP POLICY IF EXISTS "Users can view their own profile" ON users;
DROP POLICY IF EXISTS "Admins can view all users" ON users;
DROP POLICY IF EXISTS "Admins can insert users" ON users;
DROP POLICY IF EXISTS "Admins can update users" ON users;
DROP POLICY IF EXISTS "Users can update their own profile" ON users;
DROP POLICY IF EXISTS "Admins can delete users" ON users;

DROP POLICY IF EXISTS "Anyone can view roles" ON roles;

-- Drop triggers
DROP TRIGGER IF EXISTS update_admins_updated_at ON admins;
DROP TRIGGER IF EXISTS update_employees_updated_at ON employees;
DROP TRIGGER IF EXISTS update_clients_updated_at ON clients;
DROP TRIGGER IF EXISTS update_processes_updated_at ON processes;
DROP TRIGGER IF EXISTS update_jobs_updated_at ON jobs;
DROP TRIGGER IF EXISTS update_tasks_updated_at ON tasks;
DROP TRIGGER IF EXISTS update_task_assignments_updated_at ON task_assignments;
DROP TRIGGER IF EXISTS update_users_updated_at ON users;

-- Drop functions
DROP FUNCTION IF EXISTS is_admin();
DROP FUNCTION IF EXISTS is_employee();
DROP FUNCTION IF EXISTS is_client();
DROP FUNCTION IF EXISTS get_user_type();
DROP FUNCTION IF EXISTS is_manager_or_admin();
DROP FUNCTION IF EXISTS update_updated_at_column();

-- Drop tables (in correct order due to foreign keys)
DROP TABLE IF EXISTS audit_logs CASCADE;
DROP TABLE IF EXISTS task_assignments CASCADE;
DROP TABLE IF EXISTS task_processes CASCADE;
DROP TABLE IF EXISTS tasks CASCADE;
DROP TABLE IF EXISTS jobs CASCADE;
DROP TABLE IF EXISTS processes CASCADE;
DROP TABLE IF EXISTS clients CASCADE;
DROP TABLE IF EXISTS employees CASCADE;
DROP TABLE IF EXISTS admins CASCADE;
DROP TABLE IF EXISTS users CASCADE;
DROP TABLE IF EXISTS roles CASCADE;

-- =====================================================
-- CLEANUP COMPLETE
-- =====================================================
-- Now run schema.sql to create the new schema
-- =====================================================
