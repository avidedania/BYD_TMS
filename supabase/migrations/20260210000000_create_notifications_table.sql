CREATE TABLE IF NOT EXISTS notifications (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  type TEXT NOT NULL CHECK (type IN ('task_assigned', 'comment_added', 'status_change', 'file_uploaded')),
  title TEXT NOT NULL,
  message TEXT NOT NULL,
  link TEXT,
  read BOOLEAN DEFAULT FALSE,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Enable RLS
ALTER TABLE notifications ENABLE ROW LEVEL SECURITY;

-- Policies
CREATE POLICY "Users can view their own notifications"
  ON notifications FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id);

CREATE POLICY "Users can update their own notifications"
  ON notifications FOR UPDATE
  TO authenticated
  USING (auth.uid() = user_id);
  
-- Allow system/triggers to insert notifications (service role or implicit via functions if we used them, but for now we insert via API with RLS checks or service role)
-- For simplicity in this app, we might check if 'authenticated' can insert if they are triggering it for others? 
-- Actually, usually notifications are created by the *actor* for *another user*.
-- So User A acts, triggers notification for User B.
-- User A needs INSERT permission on notifications where user_id = User B.

CREATE POLICY "Users can insert notifications for others"
  ON notifications FOR INSERT
  TO authenticated
  WITH CHECK (true); -- Allow authenticated users to create notifications for anyone (simplified for this app)
