-- Manual Admin Creation Script
-- =====================================================
-- To create your first admin user, follow these steps:
-- =====================================================

-- Method 1: Via Supabase Dashboard (Recommended)
-- 1. Go to Supabase Dashboard > Authentication > Users
-- 2. Click "Add User" > "Create new user"
-- 3. Enter:
--    - Email: admin@jbtm.com
--    - Password: (set a secure password)
--    - Auto Confirm User: Yes
-- 4. Copy the User ID (UUID) that was created
-- 5. Run the SQL below, replacing 'USER_ID_FROM_STEP_4' with the actual UUID

INSERT INTO admins (id, email, full_name, is_active)
VALUES (
    'USER_ID_FROM_STEP_4',  -- Replace with UUID from Authentication > Users
    'admin@jbtm.com',
    'Admin User',
    true
)
ON CONFLICT (id) DO NOTHING;

-- Method 2: Via API (if you have access to create users programmatically)
-- Use POST /api/admins endpoint with:
-- {
--   "email": "admin@jbtm.com",
--   "full_name": "Admin User",
--   "password": "your-secure-password"
-- }
