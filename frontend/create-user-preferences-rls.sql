-- Create RLS policies for user_preferences table
-- Run this in Supabase SQL editor

-- Enable RLS on the table
ALTER TABLE user_preferences ENABLE ROW LEVEL SECURITY;

-- Policy to allow all operations (since we're using Clerk auth, not Supabase auth)
-- This is temporary - we should implement proper Clerk user ID matching later
CREATE POLICY "Allow all operations on user_preferences" ON user_preferences
    FOR ALL USING (true);
