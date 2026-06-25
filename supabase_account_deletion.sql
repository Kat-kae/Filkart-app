-- ============================================================
-- Account Deletion Requests table for FilKart
-- Run this in Supabase Dashboard → SQL Editor
-- ============================================================

CREATE TABLE IF NOT EXISTS account_deletion_requests (
  id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  email        text NOT NULL,
  reason       text,
  status       text NOT NULL DEFAULT 'pending',  -- pending | processing | completed | rejected
  requested_at timestamptz DEFAULT now(),
  processed_at timestamptz,
  created_at   timestamptz DEFAULT now()
);

-- Allow anonymous inserts (from the public website form)
ALTER TABLE account_deletion_requests ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Allow public insert" ON account_deletion_requests
  FOR INSERT
  WITH CHECK (true);

-- Only authenticated admins can view/update requests
CREATE POLICY "Admins can view all" ON account_deletion_requests
  FOR SELECT
  USING (auth.jwt() ->> 'role' = 'service_role');

CREATE POLICY "Admins can update" ON account_deletion_requests
  FOR UPDATE
  USING (auth.jwt() ->> 'role' = 'service_role');
