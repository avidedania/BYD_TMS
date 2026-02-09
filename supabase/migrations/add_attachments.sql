-- File Attachments System Migration
-- Created: 2026-02-07
-- Purpose: Enable users to upload and manage files attached to tasks and jobs

-- Create attachments table
CREATE TABLE IF NOT EXISTS attachments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  task_id UUID REFERENCES tasks(id) ON DELETE CASCADE,
  job_id UUID REFERENCES jobs(id) ON DELETE CASCADE,
  uploaded_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  file_name VARCHAR(255) NOT NULL,
  file_size BIGINT NOT NULL, -- bytes
  file_type VARCHAR(100) NOT NULL, -- MIME type
  storage_path TEXT NOT NULL, -- Supabase storage path
  created_at TIMESTAMPTZ DEFAULT NOW(),
  
  -- Either task_id or job_id must be set, not both
  CONSTRAINT attachment_parent CHECK (
    (task_id IS NOT NULL AND job_id IS NULL) OR
    (task_id IS NULL AND job_id IS NOT NULL)
  )
);

-- Indexes for performance
CREATE INDEX IF NOT EXISTS idx_attachments_task ON attachments(task_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_attachments_job ON attachments(job_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_attachments_user ON attachments(uploaded_by);

-- Enable RLS
ALTER TABLE attachments ENABLE ROW LEVEL SECURITY;

-- Policy: Users can view attachments on tasks/jobs they have access to
DROP POLICY IF EXISTS "Users can view attachments on accessible items" ON attachments;
CREATE POLICY "Users can view attachments on accessible items"
ON attachments FOR SELECT
TO authenticated
USING (
  -- Can view if they have access to the task
  (task_id IS NOT NULL AND EXISTS (
    SELECT 1 FROM tasks t
    WHERE t.id = attachments.task_id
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
    WHERE j.id = attachments.job_id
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

-- Policy: Users can upload attachments to accessible items
DROP POLICY IF EXISTS "Users can upload attachments to accessible items" ON attachments;
CREATE POLICY "Users can upload attachments to accessible items"
ON attachments FOR INSERT
TO authenticated
WITH CHECK (
  uploaded_by = auth.uid()
  AND (
    -- Can upload to accessible tasks
    (task_id IS NOT NULL AND EXISTS (
      SELECT 1 FROM tasks t
      WHERE t.id = attachments.task_id
      AND (
        EXISTS (SELECT 1 FROM admins WHERE id = auth.uid())
        OR EXISTS (SELECT 1 FROM task_assignments ta WHERE ta.task_id = t.id AND ta.assigned_to = auth.uid())
        OR EXISTS (SELECT 1 FROM jobs j WHERE j.id = t.job_id AND j.client_id = auth.uid())
      )
    ))
    OR
    -- Can upload to accessible jobs
    (job_id IS NOT NULL AND EXISTS (
      SELECT 1 FROM jobs j
      WHERE j.id = attachments.job_id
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

-- Policy: Users can delete their own attachments
DROP POLICY IF EXISTS "Users can delete own attachments" ON attachments;
CREATE POLICY "Users can delete own attachments"
ON attachments FOR DELETE
TO authenticated
USING (uploaded_by = auth.uid());

-- Create storage bucket (run this in Supabase Dashboard SQL Editor separately if needed)
-- INSERT INTO storage.buckets (id, name, public)
-- VALUES ('task-attachments', 'task-attachments', false)
-- ON CONFLICT (id) DO NOTHING;

-- Storage policies (run these in Supabase Dashboard SQL Editor separately if needed)
-- Note: These need to be run in the Supabase Dashboard, not in migrations

-- Upload policy
-- CREATE POLICY "Authenticated users can upload files"
-- ON storage.objects FOR INSERT
-- TO authenticated
-- WITH CHECK (
--   bucket_id = 'task-attachments'
--   AND auth.uid() IS NOT NULL
-- );

-- View policy
-- CREATE POLICY "Users can view files"
-- ON storage.objects FOR SELECT
-- TO authenticated
-- USING (bucket_id = 'task-attachments');

-- Delete policy
-- CREATE POLICY "Users can delete own files"
-- ON storage.objects FOR DELETE
-- TO authenticated
-- USING (
--   bucket_id = 'task-attachments'
--   AND owner = auth.uid()
-- );
