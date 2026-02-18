-- =====================================================
-- Fix infinite recursion in admins RLS policies
-- =====================================================
-- The policy "EXISTS (SELECT 1 FROM admins WHERE id = auth.uid())" causes
-- infinite recursion because checking it requires reading admins, which
-- triggers the same policy again. Use a SECURITY DEFINER function so the
-- check runs with elevated privileges and does not trigger RLS.
-- =====================================================

-- 1. Create helper that bypasses RLS (runs as owner)
CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS boolean
LANGUAGE sql
SECURITY DEFINER
SET search_path = public
STABLE
AS $$
  SELECT EXISTS (SELECT 1 FROM public.admins WHERE id = auth.uid());
$$;

-- 2. Drop all existing policies on admins (names may vary by migration order)
DO $$
DECLARE
  pol RECORD;
BEGIN
  FOR pol IN
    SELECT policyname FROM pg_policies WHERE tablename = 'admins'
  LOOP
    EXECUTE format('DROP POLICY IF EXISTS %I ON admins', pol.policyname);
  END LOOP;
END $$;

-- 3. Recreate non-recursive policies

-- Admins can read their own row (no recursion)
CREATE POLICY "admins_select_own"
  ON admins FOR SELECT TO authenticated
  USING (id = auth.uid());

-- Admins can read all admin rows if they are an admin (uses function, no recursion)
CREATE POLICY "admins_select_all_if_admin"
  ON admins FOR SELECT TO authenticated
  USING (is_admin());

-- Admins can insert (only if already admin)
CREATE POLICY "admins_insert"
  ON admins FOR INSERT TO authenticated
  WITH CHECK (is_admin());

-- Admins can update own row
CREATE POLICY "admins_update_own"
  ON admins FOR UPDATE TO authenticated
  USING (id = auth.uid());

-- Admins can update any admin row if they are an admin
CREATE POLICY "admins_update_all_if_admin"
  ON admins FOR UPDATE TO authenticated
  USING (is_admin());

-- Admins can delete (only if admin)
CREATE POLICY "admins_delete"
  ON admins FOR DELETE TO authenticated
  USING (is_admin());
