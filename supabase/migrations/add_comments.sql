-- Comments System Migration
-- Created: 2026-02-07
-- Purpose: Enable users to comment on tasks and jobs

-- Create comments table
CREATE TABLE IF NOT EXISTS comments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  task_id UUID REFERENCES tasks(id) ON DELETE CASCADE,
  job_id UUID REFERENCES jobs(id) ON DELETE CASCADE,
  user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE,
  user_type VARCHAR(20) NOT NULL, -- 'admin', 'employee', 'client'
  user_name VARCHAR(255) NOT NULL, -- Cached for display
  comment_text TEXT NOT NULL,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW(),
  
  -- Either task_id or job_id must be set, not both
  CONSTRAINT comment_parent CHECK (
    (task_id IS NOT NULL AND job_id IS NULL) OR
    (task_id IS NULL AND job_id IS NOT NULL)
  )
);

-- Indexes for performance
CREATE INDEX IF NOT EXISTS idx_comments_task ON comments(task_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_comments_job ON comments(job_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_comments_user ON comments(user_id);

-- Auto-update timestamp function
CREATE OR REPLACE FUNCTION update_comments_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Trigger for auto-updating updated_at
DROP TRIGGER IF EXISTS comments_updated_at ON comments;
CREATE TRIGGER comments_updated_at
BEFORE UPDATE ON comments
FOR EACH ROW
EXECUTE FUNCTION update_comments_updated_at();

-- Enable RLS
ALTER TABLE comments ENABLE ROW LEVEL SECURITY;

-- Policy: Users can view comments on tasks/jobs they have access to
DROP POLICY IF EXISTS "Users can view comments on accessible tasks" ON comments;
CREATE POLICY "Users can view comments on accessible tasks"
ON comments FOR SELECT
TO authenticated
USING (
  -- Can view if they have access to the task
  (task_id IS NOT NULL AND EXISTS (
    SELECT 1 FROM tasks t
    WHERE t.id = comments.task_id
    AND (
      -- Admin can see all
      EXISTS (SELECT 1 FROM admins WHERE id = auth.uid())
      -- Employee can see assigned tasks
      OR EXISTS (SELECT 1 FROM task_assignments ta WHERE ta.task_id = t.id AND ta.assigned_to = auth.uid())
      -- Client can see their job's tasks
      OR EXISTS (SELECT 1 FROM jobs j WHERE j.id = t.job_id AND j.client_id = auth.uid())
    )
  ))
  OR
  -- Can view if they have access to the job
  (job_id IS NOT NULL AND EXISTS (
    SELECT 1 FROM jobs j
    WHERE j.id = comments.job_id
    AND (
      -- Admin can see all
      EXISTS (SELECT 1 FROM admins WHERE id = auth.uid())
      -- Client can see their jobs
      OR j.client_id = auth.uid()
      -- Employee can see jobs with assigned tasks
      OR EXISTS (
        SELECT 1 FROM tasks t
        JOIN task_assignments ta ON ta.task_id = t.id
        WHERE t.job_id = j.id AND ta.assigned_to = auth.uid()
      )
    )
  ))
);

-- Policy: Users can create comments on tasks/jobs they have access to
DROP POLICY IF EXISTS "Users can create comments on accessible items" ON comments;
CREATE POLICY "Users can create comments on accessible items"
ON comments FOR INSERT
TO authenticated
WITH CHECK (
  user_id = auth.uid()
  AND (
    -- Can comment on accessible tasks
    (task_id IS NOT NULL AND EXISTS (
      SELECT 1 FROM tasks t
      WHERE t.id = comments.task_id
      AND (
        EXISTS (SELECT 1 FROM admins WHERE id = auth.uid())
        OR EXISTS (SELECT 1 FROM task_assignments ta WHERE ta.task_id = t.id AND ta.assigned_to = auth.uid())
        OR EXISTS (SELECT 1 FROM jobs j WHERE j.id = t.job_id AND j.client_id = auth.uid())
      )
    ))
    OR
    -- Can comment on accessible jobs
    (job_id IS NOT NULL AND EXISTS (
      SELECT 1 FROM jobs j
      WHERE j.id = comments.job_id
      AND (
        EXISTS (SELECT 1 FROM admins WHERE id = auth.uid())
        OR j.client_id = auth.uid()
        OR EXISTS (
          SELECT 1 FROM tasks t
          JOIN task_assignments ta ON ta.task_id = t.id
          WHERE t.job_id = j.id AND ta.assigned_to = auth.uid()
        )
      )
    ))
  )
);

-- Policy: Users can update their own comments
DROP POLICY IF EXISTS "Users can update own comments" ON comments;
CREATE POLICY "Users can update own comments"
ON comments FOR UPDATE
TO authenticated
USING (user_id = auth.uid())
WITH CHECK (user_id = auth.uid());

-- Policy: Users can delete their own comments
DROP POLICY IF EXISTS "Users can delete own comments" ON comments;
CREATE POLICY "Users can delete own comments"
ON comments FOR DELETE
TO authenticated
USING (user_id = auth.uid());
