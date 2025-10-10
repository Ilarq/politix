-- Production SQL for Supabase to ensure user_discussions table is properly set up
-- Run this in your Supabase SQL editor

-- Enable UUID extension if not already enabled
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- Drop and recreate the user_discussions table to ensure proper schema
DROP TABLE IF EXISTS user_discussions CASCADE;

-- Create the user_discussions table with proper UUID primary key
CREATE TABLE user_discussions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id TEXT NOT NULL,
    title TEXT NOT NULL,
    content TEXT NOT NULL,
    article_id TEXT,
    type TEXT DEFAULT 'general',
    author TEXT DEFAULT 'You',
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    upvotes INTEGER DEFAULT 0,
    downvotes INTEGER DEFAULT 0,
    comment_count INTEGER DEFAULT 0,
    top_comment JSONB
);

-- Create indexes for better performance
CREATE INDEX IF NOT EXISTS idx_user_discussions_user_id ON user_discussions(user_id);
CREATE INDEX IF NOT EXISTS idx_user_discussions_article_id ON user_discussions(article_id);
CREATE INDEX IF NOT EXISTS idx_user_discussions_created_at ON user_discussions(created_at DESC);

-- Enable Row Level Security
ALTER TABLE user_discussions ENABLE ROW LEVEL SECURITY;

-- Create policy to allow all operations (since we handle auth in the API)
CREATE POLICY "Allow all operations on user_discussions" ON user_discussions
    FOR ALL USING (true) WITH CHECK (true);

-- Insert a test record to verify everything works
INSERT INTO user_discussions (user_id, title, content, article_id, type, author)
VALUES ('test-user-production', 'Test Discussion', 'This is a test discussion to verify the table works in production', 'test-article-production', 'test', 'Test Author');

-- Verify the table was created correctly
SELECT 
    table_name,
    column_name,
    data_type,
    is_nullable,
    column_default
FROM information_schema.columns 
WHERE table_name = 'user_discussions' 
ORDER BY ordinal_position;

-- Show the test record
SELECT * FROM user_discussions WHERE user_id = 'test-user-production';

-- Clean up the test record
DELETE FROM user_discussions WHERE user_id = 'test-user-production';
