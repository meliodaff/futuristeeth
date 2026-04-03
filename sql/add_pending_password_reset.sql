-- Add pending password reset columns to users table
-- This allows temporary password storage for reset workflow without service role key

ALTER TABLE users ADD COLUMN IF NOT EXISTS pending_password TEXT;
ALTER TABLE users ADD COLUMN IF NOT EXISTS pending_password_expires_at TIMESTAMP WITH TIME ZONE;

-- Create index for quick lookup during login
CREATE INDEX IF NOT EXISTS idx_users_pending_password 
ON users(user_id) 
WHERE pending_password IS NOT NULL;
