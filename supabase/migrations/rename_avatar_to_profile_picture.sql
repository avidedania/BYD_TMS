-- Rename avatar_url to profile_picture_url in user tables
ALTER TABLE admins RENAME COLUMN avatar_url TO profile_picture_url;
ALTER TABLE employees RENAME COLUMN avatar_url TO profile_picture_url;
ALTER TABLE clients RENAME COLUMN avatar_url TO profile_picture_url;

-- Create storage bucket for profile pictures
INSERT INTO storage.buckets (id, name, public)
VALUES ('profile_pictures', 'profile_pictures', true)
ON CONFLICT (id) DO NOTHING;

-- Policies for profile_pictures bucket

-- Allow authenticated users to upload their own profile picture
CREATE POLICY "Users can upload own profile picture"
ON storage.objects FOR INSERT
TO authenticated
WITH CHECK (
  bucket_id = 'profile_pictures'
  AND auth.uid()::text = (storage.foldername(name))[1]
);

-- Allow anyone to view profile pictures
CREATE POLICY "Anyone can view profile pictures"
ON storage.objects FOR SELECT
TO public
USING (bucket_id = 'profile_pictures');

-- Allow users to update their own profile picture
CREATE POLICY "Users can update own profile picture"
ON storage.objects FOR UPDATE
TO authenticated
USING (
  bucket_id = 'profile_pictures'
  AND auth.uid()::text = (storage.foldername(name))[1]
);

-- Allow users to delete their own profile picture
CREATE POLICY "Users can delete own profile picture"
ON storage.objects FOR DELETE
TO authenticated
USING (
  bucket_id = 'profile_pictures'
  AND auth.uid()::text = (storage.foldername(name))[1]
);
