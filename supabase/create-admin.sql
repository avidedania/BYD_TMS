-- =====================================================
-- CREATE FIRST ADMIN USER
-- =====================================================
-- This script creates the first admin user
-- Email: admin@example.com
-- Password: admin@123
-- =====================================================

-- IMPORTANT: This script uses Supabase's auth.users table
-- You need to run this in the Supabase SQL Editor with admin privileges

-- Step 1: Create the auth user
-- Note: In Supabase, you typically create users via the Dashboard or API
-- This SQL approach requires the pgcrypto extension for password hashing

-- Enable pgcrypto extension if not already enabled
CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- Insert into auth.users (Supabase's authentication table)
-- Note: This is a simplified version. In production, use Supabase Dashboard or API
INSERT INTO auth.users (
  instance_id,
  id,
  aud,
  role,
  email,
  encrypted_password,
  email_confirmed_at,
  created_at,
  updated_at,
  confirmation_token,
  recovery_token,
  email_change_token_new,
  email_change
)
VALUES (
  '00000000-0000-0000-0000-000000000000',
  gen_random_uuid(),
  'authenticated',
  'authenticated',
  'admin@example.com',
  crypt('admin@123', gen_salt('bf')),
  NOW(),
  NOW(),
  NOW(),
  '',
  '',
  '',
  ''
)
ON CONFLICT (email) DO NOTHING
RETURNING id;

-- Step 2: Get the user ID and insert into admins table
-- You'll need to replace USER_ID_HERE with the actual UUID returned above
-- Or use this alternative approach:

DO $$
DECLARE
  admin_user_id UUID;
BEGIN
  -- Get the user ID from auth.users
  SELECT id INTO admin_user_id 
  FROM auth.users 
  WHERE email = 'admin@example.com';
  
  -- Insert into admins table
  INSERT INTO admins (id, email, full_name, is_active)
  VALUES (
    admin_user_id,
    'admin@example.com',
    'System Administrator',
    true
  )
  ON CONFLICT (id) DO NOTHING;
  
  RAISE NOTICE 'Admin user created with ID: %', admin_user_id;
END $$;

-- =====================================================
-- ALTERNATIVE METHOD (RECOMMENDED)
-- =====================================================
-- Instead of running this SQL, use Supabase Dashboard:
-- 1. Go to Authentication > Users
-- 2. Click "Add User" > "Create new user"
-- 3. Email: admin@example.com
-- 4. Password: admin@123
-- 5. Auto Confirm User: YES
-- 6. Copy the user UUID
-- 7. Run this SQL with the UUID:

/*
INSERT INTO admins (id, email, full_name, is_active)
VALUES (
  'PASTE_UUID_HERE',
  'admin@example.com',
  'System Administrator',
  true
);
*/
