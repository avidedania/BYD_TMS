-- Enable RLS on tables if not already enabled (good practice to ensure)
ALTER TABLE admins ENABLE ROW LEVEL SECURITY;
ALTER TABLE employees ENABLE ROW LEVEL SECURITY;
ALTER TABLE clients ENABLE ROW LEVEL SECURITY;

-- Policy: Admins can view their own profile
CREATE POLICY "Admins can view own profile" ON admins
    FOR SELECT
    TO authenticated
    USING (auth.uid() = id);

-- Policy: Admins can update their own profile
CREATE POLICY "Admins can update own profile" ON admins
    FOR UPDATE
    TO authenticated
    USING (auth.uid() = id);

-- Policy: Employees can view their own profile
CREATE POLICY "Employees can view own profile" ON employees
    FOR SELECT
    TO authenticated
    USING (auth.uid() = id);

-- Policy: Employees can update their own profile
CREATE POLICY "Employees can update own profile" ON employees
    FOR UPDATE
    TO authenticated
    USING (auth.uid() = id);

-- Policy: Clients can view their own profile
CREATE POLICY "Clients can view own profile" ON clients
    FOR SELECT
    TO authenticated
    USING (auth.uid() = id);

-- Policy: Clients can update their own profile
CREATE POLICY "Clients can update own profile" ON clients
    FOR UPDATE
    TO authenticated
    USING (auth.uid() = id);
