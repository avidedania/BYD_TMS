-- =====================================================
-- Quick Fix: Insert Admin User into Database
-- =====================================================
-- This script will help you add your admin user to the admins table
-- =====================================================

-- STEP 1: Find your admin user's UUID
-- Go to Supabase Dashboard → Authentication → Users
-- Find the user with email: admin@jbtm.com
-- Copy the UUID (it looks like: 12345678-1234-1234-1234-123456789abc)

-- STEP 2: Replace 'PASTE_YOUR_ADMIN_UUID_HERE' below with the actual UUID
-- Then run this SQL in Supabase SQL Editor

INSERT INTO admins (id, email, full_name, is_active)
VALUES (
  '335cf7a6-71fb-438f-9d15-dca5b21c36ce'::uuid,
  'admin@jbtm.com',
  'Admin User',
  true
)
ON CONFLICT (id) DO UPDATE
SET email = EXCLUDED.email,
    full_name = EXCLUDED.full_name,
    is_active = EXCLUDED.is_active;

-- STEP 3: Verify the insert worked
SELECT * FROM admins WHERE email = 'admin@jbtm.com';

-- You should see one row with your admin user
-- Now try logging in again!

-- =====================================================
-- OPTIONAL: Add Employee and Client Users
-- =====================================================
-- If you also created employee@jbtm.com and client@jbtm.com,
-- get their UUIDs and run these as well:

-- Employee:
-- INSERT INTO employees (id, email, full_name, phone, department, hourly_rate, is_active)
-- VALUES (
--   'PASTE_EMPLOYEE_UUID_HERE'::uuid,
--   'employee@jbtm.com',
--   'John Employee',
--   '+1234567890',
--   'Development',
--   50.00,
--   true
-- )
-- ON CONFLICT (id) DO UPDATE
-- SET email = EXCLUDED.email,
--     full_name = EXCLUDED.full_name;

-- Client:
-- INSERT INTO clients (id, email, full_name, company_name, phone, address, is_active)
-- VALUES (
--   'PASTE_CLIENT_UUID_HERE'::uuid,
--   'client@jbtm.com',
--   'Jane Client',
--   'ABC Company',
--   '+0987654321',
--   '123 Business St, City, State 12345',
--   true
-- )
-- ON CONFLICT (id) DO UPDATE
-- SET email = EXCLUDED.email,
--     full_name = EXCLUDED.full_name;
