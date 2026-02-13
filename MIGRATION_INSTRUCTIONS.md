# Database Migration Instructions

## Add hourly_rate Column to Employees Table

**IMPORTANT:** You need to run this SQL migration in your Supabase database before creating/editing contributors.

### Steps:

1. **Open Supabase Dashboard**
   - Go to your Supabase project dashboard
   - Navigate to **SQL Editor**

2. **Run this SQL:**

```sql
-- Add hourly_rate column to employees table
ALTER TABLE employees 
ADD COLUMN IF NOT EXISTS hourly_rate DECIMAL(10, 2);

-- Add comment to the column
COMMENT ON COLUMN employees.hourly_rate IS 'Hourly rate in rupees per hour for the employee/contributor';
```

3. **Verify the column was added:**
   - Go to **Table Editor** → **employees** table
   - You should see the `hourly_rate` column with type `decimal`

4. **After running the migration:**
   - Refresh your browser
   - Try creating/editing a contributor again
   - The hourly_rate field should now work properly

### Note:
The migration file is located at: `supabase/migrations/add_hourly_rate_to_employees.sql`
