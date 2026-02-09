-- =====================================================
-- Create Test Users for Task Management System
-- =====================================================
-- This script creates test users for admin, employee, and client roles
-- Run this in Supabase SQL Editor AFTER running schema.sql
-- =====================================================

-- NOTE: You need to create these users in Supabase Auth Dashboard first:
-- 1. Go to Authentication > Users in Supabase Dashboard
-- 2. Click "Add User" and create:
--    - admin@jbtm.com (password: admin@123)
--    - employee@jbtm.com (password: employee@123)
--    - client@jbtm.com (password: client@123)
-- 3. Copy the user IDs and replace the UUIDs below
-- 4. Then run this SQL script

-- =====================================================
-- ADMIN USER
-- =====================================================
-- Replace 'YOUR_ADMIN_USER_ID' with the actual UUID from Supabase Auth
INSERT INTO admins (id, email, full_name, is_active)
VALUES (
  'YOUR_ADMIN_USER_ID'::uuid,
  'admin@jbtm.com',
  'Admin User',
  true
)
ON CONFLICT (id) DO NOTHING;

-- =====================================================
-- EMPLOYEE USER
-- =====================================================
-- Replace 'YOUR_EMPLOYEE_USER_ID' with the actual UUID from Supabase Auth
INSERT INTO employees (id, email, full_name, phone, department, hourly_rate, is_active)
VALUES (
  'YOUR_EMPLOYEE_USER_ID'::uuid,
  'employee@jbtm.com',
  'John Employee',
  '+1234567890',
  'Development',
  50.00,
  true
)
ON CONFLICT (id) DO NOTHING;

-- =====================================================
-- CLIENT USER
-- =====================================================
-- Replace 'YOUR_CLIENT_USER_ID' with the actual UUID from Supabase Auth
INSERT INTO clients (id, email, full_name, company_name, phone, address, is_active)
VALUES (
  'YOUR_CLIENT_USER_ID'::uuid,
  'client@jbtm.com',
  'Jane Client',
  'ABC Company',
  '+0987654321',
  '123 Business St, City, State 12345',
  true
)
ON CONFLICT (id) DO NOTHING;

-- =====================================================
-- VERIFICATION QUERIES
-- =====================================================
-- Run these to verify the users were created successfully:

-- Check admins
SELECT * FROM admins;

-- Check employees
SELECT * FROM employees;

-- Check clients
SELECT * FROM clients;

-- =====================================================
-- SETUP COMPLETE
-- =====================================================
