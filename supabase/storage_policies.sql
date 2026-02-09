-- Storage Policies for task-attachments bucket
-- Run these commands in Supabase Dashboard → SQL Editor

-- 1. Upload policy - Allow authenticated users to upload files
CREATE POLICY "Authenticated users can upload files"
ON storage.objects FOR INSERT
TO authenticated
WITH CHECK (
  bucket_id = 'task-attachments'
  AND auth.uid() IS NOT NULL
);

-- 2. View policy - Allow authenticated users to view files
CREATE POLICY "Users can view files"
ON storage.objects FOR SELECT
TO authenticated
USING (bucket_id = 'task-attachments');

-- 3. Delete policy - Allow users to delete their own files
CREATE POLICY "Users can delete own files"
ON storage.objects FOR DELETE
TO authenticated
USING (
  bucket_id = 'task-attachments'
  AND owner = auth.uid()
);
