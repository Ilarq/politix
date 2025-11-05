-- Create referral system tables

-- Table to store user referral codes
CREATE TABLE IF NOT EXISTS user_referrals (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id TEXT NOT NULL UNIQUE,
  referral_code TEXT NOT NULL UNIQUE,
  referral_count INTEGER DEFAULT 0,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Table to track referral signups
CREATE TABLE IF NOT EXISTS referral_signups (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  referrer_user_id TEXT NOT NULL,
  user_id TEXT NOT NULL UNIQUE, -- The user who signed up via referral
  referral_code TEXT NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Indexes for better performance
CREATE INDEX IF NOT EXISTS idx_user_referrals_user_id ON user_referrals(user_id);
CREATE INDEX IF NOT EXISTS idx_user_referrals_code ON user_referrals(referral_code);
CREATE INDEX IF NOT EXISTS idx_referral_signups_referrer ON referral_signups(referrer_user_id);
CREATE INDEX IF NOT EXISTS idx_referral_signups_user_id ON referral_signups(user_id);
CREATE INDEX IF NOT EXISTS idx_referral_signups_code ON referral_signups(referral_code);

-- Function to increment referral count
CREATE OR REPLACE FUNCTION increment_referral_count(referral_code_param TEXT)
RETURNS void AS $$
BEGIN
  UPDATE user_referrals
  SET referral_count = referral_count + 1,
      updated_at = NOW()
  WHERE referral_code = referral_code_param;
END;
$$ LANGUAGE plpgsql;

-- Enable Row Level Security
ALTER TABLE user_referrals ENABLE ROW LEVEL SECURITY;
ALTER TABLE referral_signups ENABLE ROW LEVEL SECURITY;

-- Create RLS policies to allow all operations (auth is handled at API level with Clerk)
-- Drop existing policies if they exist
DROP POLICY IF EXISTS "Allow all operations on user_referrals" ON user_referrals;
DROP POLICY IF EXISTS "Allow all operations on referral_signups" ON referral_signups;

-- Create policies that allow all operations
CREATE POLICY "Allow all operations on user_referrals" ON user_referrals
    FOR ALL USING (true) WITH CHECK (true);

CREATE POLICY "Allow all operations on referral_signups" ON referral_signups
    FOR ALL USING (true) WITH CHECK (true);

-- Grant permissions to authenticated and anonymous roles
GRANT SELECT, INSERT, UPDATE, DELETE ON user_referrals TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON user_referrals TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON referral_signups TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON referral_signups TO anon;

-- Grant execute permission on the function
GRANT EXECUTE ON FUNCTION increment_referral_count(TEXT) TO authenticated;
GRANT EXECUTE ON FUNCTION increment_referral_count(TEXT) TO anon;

