-- Create OTP codes table for patient signup verification
CREATE TABLE IF NOT EXISTS otp_codes (
  otp_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  email VARCHAR(255) NOT NULL,
  code VARCHAR(6) NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  expires_at TIMESTAMP WITH TIME ZONE NOT NULL,
  is_used BOOLEAN DEFAULT FALSE,
  attempt_count INTEGER DEFAULT 0
);

-- Create index for fast email lookups
CREATE INDEX IF NOT EXISTS idx_otp_codes_email ON otp_codes(email);

-- Create index for expiry cleanup
CREATE INDEX IF NOT EXISTS idx_otp_codes_expires_at ON otp_codes(expires_at);

-- Enable Row Level Security
ALTER TABLE otp_codes ENABLE ROW LEVEL SECURITY;

-- Create policy to allow public insert (for signup flow)
CREATE POLICY "Allow insert otp codes" 
  ON otp_codes FOR INSERT 
  WITH CHECK (true);

-- Create policy to allow verification queries
CREATE POLICY "Allow select otp codes" 
  ON otp_codes FOR SELECT 
  USING (true);

-- Create policy to allow update (mark as used)
CREATE POLICY "Allow update otp codes" 
  ON otp_codes FOR UPDATE 
  WITH CHECK (true);
