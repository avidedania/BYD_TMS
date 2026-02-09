# Setup Test Users for Login System

## Step 1: Create Users in Supabase Auth Dashboard

1. **Open Supabase Dashboard**
   - Go to https://supabase.com/dashboard
   - Select your project: `pdeokdgwjdpbxkqcvywy`

2. **Navigate to Authentication**
   - Click on "Authentication" in the left sidebar
   - Click on "Users" tab

3. **Create Admin User**
   - Click "Add User" button
   - Email: `admin@jbtm.com`
   - Password: `admin@123`
   - Check "Auto Confirm User"
   - Click "Create User"
   - **Copy the User ID** (UUID) - you'll need this!

4. **Create Employee User**
   - Click "Add User" button
   - Email: `employee@jbtm.com`
   - Password: `employee@123`
   - Check "Auto Confirm User"
   - Click "Create User"
   - **Copy the User ID** (UUID)

5. **Create Client User**
   - Click "Add User" button
   - Email: `client@jbtm.com`
   - Password: `client@123`
   - Check "Auto Confirm User"
   - Click "Create User"
   - **Copy the User ID** (UUID)

---

## Step 2: Add Users to Database Tables

1. **Open SQL Editor**
   - In Supabase Dashboard, click "SQL Editor" in the left sidebar
   - Click "New Query"

2. **Run the following SQL** (replace the UUIDs with the ones you copied):

```sql
-- Insert Admin
INSERT INTO admins (id, email, full_name, is_active)
VALUES (
  'PASTE_ADMIN_USER_ID_HERE'::uuid,
  'admin@jbtm.com',
  'Admin User',
  true
)
ON CONFLICT (id) DO NOTHING;

-- Insert Employee
INSERT INTO employees (id, email, full_name, phone, department, hourly_rate, is_active)
VALUES (
  'PASTE_EMPLOYEE_USER_ID_HERE'::uuid,
  'employee@jbtm.com',
  'John Employee',
  '+1234567890',
  'Development',
  50.00,
  true
)
ON CONFLICT (id) DO NOTHING;

-- Insert Client
INSERT INTO clients (id, email, full_name, company_name, phone, address, is_active)
VALUES (
  'PASTE_CLIENT_USER_ID_HERE'::uuid,
  'client@jbtm.com',
  'Jane Client',
  'ABC Company',
  '+0987654321',
  '123 Business St, City, State 12345',
  true
)
ON CONFLICT (id) DO NOTHING;
```

3. **Click "Run"** to execute the SQL

---

## Step 3: Verify Setup

Run these queries in SQL Editor to verify:

```sql
-- Check all users
SELECT * FROM admins;
SELECT * FROM employees;
SELECT * FROM clients;
```

You should see one row in each table.

---

## Step 4: Test Login

1. **Start the dev server** (if not already running):
   ```bash
   npm run dev
   ```

2. **Open browser**: http://localhost:3000

3. **Test each user type**:
   - **Admin**: admin@jbtm.com / admin@123 → Should redirect to `/admin_dashboard`
   - **Employee**: employee@jbtm.com / employee@123 → Should redirect to `/employee_dashboard`
   - **Client**: client@jbtm.com / client@123 → Should redirect to `/client_dashboard`

---

## Troubleshooting

### "User type not found" error
- Make sure you ran the SQL INSERT statements
- Verify the UUIDs match between Auth users and database tables
- Check that RLS policies are enabled (they should be from schema.sql)

### Can't sign in
- Verify users are created in Supabase Auth Dashboard
- Check that "Auto Confirm User" was checked
- Verify email and password are correct

### Redirects to wrong dashboard
- Check the user exists in the correct table (admins/employees/clients)
- Verify only ONE entry exists per user (not in multiple tables)

---

## Quick Reference

**Test Credentials:**
- Admin: `admin@jbtm.com` / `admin@123`
- Employee: `employee@jbtm.com` / `employee@123`
- Client: `client@jbtm.com` / `client@123`

**Dashboard URLs:**
- Admin: http://localhost:3000/admin_dashboard
- Employee: http://localhost:3000/employee_dashboard
- Client: http://localhost:3000/client_dashboard
