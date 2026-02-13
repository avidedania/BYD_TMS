-- Create First Admin User
-- Run this SQL in Supabase SQL Editor after creating the auth user
-- 
-- Step 1: First, create the auth user in Supabase Dashboard > Authentication > Users
--   Email: admin@jbtm.com
--   Password: (set a secure password)
--   Copy the User ID after creation
--
-- Step 2: Then run this SQL, replacing 'USER_ID_HERE' with the actual user ID from Step 1

-- Insert admin record (replace USER_ID_HERE with actual UUID from auth.users)
INSERT INTO admins (id, email, full_name, is_active)
VALUES (
    'USER_ID_HERE',  -- Replace with actual UUID from auth.users table
    'admin@jbtm.com',
    'Admin User',
    true
)
ON CONFLICT (id) DO NOTHING;

-- Alternative: If you want to create via SQL directly (requires service role)
-- You'll need to use Supabase Admin API or create via dashboard first
