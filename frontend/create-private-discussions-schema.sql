-- Create schema for private discussions feature

-- Add columns to user_discussions table for private discussions
ALTER TABLE user_discussions 
ADD COLUMN IF NOT EXISTS is_private BOOLEAN DEFAULT FALSE,
ADD COLUMN IF NOT EXISTS private_code TEXT UNIQUE;

-- Create index for faster lookups by private code
CREATE INDEX IF NOT EXISTS idx_user_discussions_private_code ON user_discussions(private_code) WHERE is_private = TRUE;

-- Create table to track who has joined private discussions
CREATE TABLE IF NOT EXISTS private_discussion_members (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    discussion_id UUID NOT NULL REFERENCES user_discussions(id) ON DELETE CASCADE,
    user_id TEXT NOT NULL,
    joined_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    UNIQUE(discussion_id, user_id)
);

-- Create indexes for better performance
CREATE INDEX IF NOT EXISTS idx_private_discussion_members_discussion_id ON private_discussion_members(discussion_id);
CREATE INDEX IF NOT EXISTS idx_private_discussion_members_user_id ON private_discussion_members(user_id);

-- Enable Row Level Security
ALTER TABLE private_discussion_members ENABLE ROW LEVEL SECURITY;

-- Create policy to allow all operations (auth is handled at API level)
DROP POLICY IF EXISTS "Allow all operations on private_discussion_members" ON private_discussion_members;
CREATE POLICY "Allow all operations on private_discussion_members" ON private_discussion_members
    FOR ALL USING (true) WITH CHECK (true);




