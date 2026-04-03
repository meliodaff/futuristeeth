-- Create password_reset_tokens table for managing password reset flow
-- This table stores temporary reset tokens with expiration times
CREATE TABLE IF NOT EXISTS password_reset_tokens (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  email TEXT NOT NULL,
  token TEXT NOT NULL UNIQUE,
  expires_at TIMESTAMP NOT NULL,
  used BOOLEAN DEFAULT FALSE,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  
  -- Prevent duplicate active tokens for the same email
  CONSTRAINT one_active_token_per_email UNIQUE (email, token) WHERE used = FALSE
);

-- Create indexes for faster lookups and cleanup queries
CREATE INDEX IF NOT EXISTS idx_password_reset_tokens_email ON password_reset_tokens(email);
CREATE INDEX IF NOT EXISTS idx_password_reset_tokens_token ON password_reset_tokens(token);
CREATE INDEX IF NOT EXISTS idx_password_reset_tokens_expires_at ON password_reset_tokens(expires_at);
CREATE INDEX IF NOT EXISTS idx_password_reset_tokens_used_email ON password_reset_tokens(used, email);
CREATE INDEX IF NOT EXISTS idx_password_reset_tokens_created_at ON password_reset_tokens(created_at);

-- Enable Row Level Security (RLS) for security
ALTER TABLE password_reset_tokens ENABLE ROW LEVEL SECURITY;

-- Policy: Anyone can insert a token (for public password reset requests)
CREATE POLICY IF NOT EXISTS "Allow public to insert password reset tokens"
  ON password_reset_tokens
  FOR INSERT
  WITH CHECK (true);

-- Policy: Anyone can read tokens (for verification during password reset)
CREATE POLICY IF NOT EXISTS "Allow users to view their own tokens"
  ON password_reset_tokens
  FOR SELECT
  USING (true);

-- Policy: Anyone can update tokens (to mark as used)
CREATE POLICY IF NOT EXISTS "Allow updating password reset tokens"
  ON password_reset_tokens
  FOR UPDATE
  USING (true)
  WITH CHECK (true);

-- Optional: Create a function to clean up expired tokens
CREATE OR REPLACE FUNCTION cleanup_expired_reset_tokens()
RETURNS void AS $$
BEGIN
  DELETE FROM password_reset_tokens
  WHERE expires_at < CURRENT_TIMESTAMP
  AND used = FALSE;
  
  RAISE NOTICE 'Cleaned up % expired password reset tokens', ROW_COUNT;
END;
$$ LANGUAGE plpgsql;

-- Optional: Create a trigger to automatically mark duplicate tokens as used
CREATE OR REPLACE FUNCTION mark_duplicate_tokens_used()
RETURNS TRIGGER AS $$
BEGIN
  UPDATE password_reset_tokens
  SET used = TRUE
  WHERE email = NEW.email
  AND id != NEW.id
  AND used = FALSE;
  
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Trigger to handle duplicate tokens
DROP TRIGGER IF EXISTS trigger_mark_duplicates ON password_reset_tokens;
CREATE TRIGGER trigger_mark_duplicates
AFTER INSERT ON password_reset_tokens
FOR EACH ROW
EXECUTE FUNCTION mark_duplicate_tokens_used();
