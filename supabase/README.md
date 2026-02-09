# Creating the First Admin User

## Method 1: Using Supabase Dashboard (Recommended)

1. **Go to Supabase Dashboard**
   - Navigate to: https://pdeokdgwjdpbxkqcvywy.supabase.co
   - Click on **Authentication** in the left sidebar
   - Click on **Users**

2. **Create New User**
   - Click **Add User** button
   - Select **Create new user**
   - Fill in:
     - **Email**: `admin@example.com`
     - **Password**: `admin@123`
     - **Auto Confirm User**: ✅ YES (check this box)
   - Click **Create user**

3. **Copy the User UUID**
   - After creation, you'll see the new user in the list
   - Click on the user to view details
   - Copy the **UUID** (it looks like: `a1b2c3d4-e5f6-7890-abcd-ef1234567890`)

4. **Add to Admins Table**
   - Go to **SQL Editor**
   - Run this SQL (replace `PASTE_UUID_HERE` with the copied UUID):

```sql
INSERT INTO admins (id, email, full_name, is_active)
VALUES (
  'PASTE_UUID_HERE',
  'admin@example.com',
  'System Administrator',
  true
);
```

## Method 2: Using SQL Script

Alternatively, you can run the `supabase/create-admin.sql` script in the SQL Editor. However, Method 1 is more reliable.

## Verify Admin User

After creating the admin user, verify it worked:

```sql
-- Check auth.users
SELECT id, email, created_at 
FROM auth.users 
WHERE email = 'admin@example.com';

-- Check admins table
SELECT * FROM admins WHERE email = 'admin@example.com';
```

## Login Credentials

Once created, you can log in with:
- **Email**: `admin@example.com`
- **Password**: `admin@123`

## Password Change Feature

Users can change their password through the profile settings. The system supports:

1. **Self-service password change** - Users can update their own password
2. **Password reset via email** - Users can request a password reset link
3. **Admin password reset** - Admins can reset passwords for other users

See `lib/profile-utils.ts` for the implementation.
