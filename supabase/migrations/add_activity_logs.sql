-- Activity Logs Migration
-- Created: 2026-02-07
-- Purpose: Track all system actions for audit and monitoring

CREATE TABLE IF NOT EXISTS activity_logs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL,
    user_type VARCHAR(50) NOT NULL CHECK (user_type IN ('admin', 'employee', 'client')),
    action VARCHAR(100) NOT NULL,
    entity_type VARCHAR(50) NOT NULL,
    entity_id UUID,
    entity_name VARCHAR(255),
    description TEXT,
    metadata JSONB,
    ip_address VARCHAR(45),
    user_agent TEXT,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Indexes for performance
CREATE INDEX IF NOT EXISTS idx_activity_logs_user ON activity_logs(user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_activity_logs_entity ON activity_logs(entity_type, entity_id);
CREATE INDEX IF NOT EXISTS idx_activity_logs_action ON activity_logs(action, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_activity_logs_created ON activity_logs(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_activity_logs_user_type ON activity_logs(user_type, created_at DESC);

-- Enable RLS
ALTER TABLE activity_logs ENABLE ROW LEVEL SECURITY;

-- RLS Policies
CREATE POLICY "Admins can view all activity logs"
    ON activity_logs FOR SELECT
    TO authenticated
    USING (
        EXISTS (SELECT 1 FROM admins WHERE id = auth.uid())
    );

CREATE POLICY "Employees can view their own activity logs"
    ON activity_logs FOR SELECT
    TO authenticated
    USING (
        EXISTS (SELECT 1 FROM employees WHERE id = auth.uid())
        AND user_id = auth.uid()
    );

CREATE POLICY "Clients can view their own activity logs"
    ON activity_logs FOR SELECT
    TO authenticated
    USING (
        EXISTS (SELECT 1 FROM clients WHERE id = auth.uid())
        AND user_id = auth.uid()
    );

CREATE POLICY "System can insert activity logs"
    ON activity_logs FOR INSERT
    TO authenticated
    WITH CHECK (true);

-- Comments
COMMENT ON TABLE activity_logs IS 'Tracks all user actions for audit and monitoring';
COMMENT ON COLUMN activity_logs.action IS 'Action performed: created, updated, deleted, viewed, etc.';
COMMENT ON COLUMN activity_logs.entity_type IS 'Type of entity: task, job, client, employee, etc.';
COMMENT ON COLUMN activity_logs.metadata IS 'Additional context as JSON';
