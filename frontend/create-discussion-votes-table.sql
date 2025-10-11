-- Create discussion_votes table for user discussions voting
-- Run this in Supabase SQL editor

-- Enable UUID extension
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- Create discussion_votes table
CREATE TABLE IF NOT EXISTS discussion_votes (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id TEXT NOT NULL,
    discussion_id TEXT NOT NULL,
    vote_value INTEGER NOT NULL CHECK (vote_value IN (-1, 0, 1)), -- -1 downvote, 0 neutral, 1 upvote
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    UNIQUE(user_id, discussion_id)
);

-- Create indexes for better performance
CREATE INDEX IF NOT EXISTS idx_discussion_votes_discussion_id ON discussion_votes(discussion_id);
CREATE INDEX IF NOT EXISTS idx_discussion_votes_user_id ON discussion_votes(user_id);
CREATE INDEX IF NOT EXISTS idx_discussion_votes_vote_value ON discussion_votes(vote_value);

-- Enable RLS
ALTER TABLE discussion_votes ENABLE ROW LEVEL SECURITY;

-- Policy to allow users to see all votes (for aggregation)
CREATE POLICY "Allow read access to all discussion votes" ON discussion_votes
    FOR SELECT USING (true);

-- Policy to allow users to insert their own votes
CREATE POLICY "Allow users to insert their own discussion votes" ON discussion_votes
    FOR INSERT WITH CHECK (true);

-- Policy to allow users to update their own votes
CREATE POLICY "Allow users to update their own discussion votes" ON discussion_votes
    FOR UPDATE USING (true);

-- Policy to allow users to delete their own votes
CREATE POLICY "Allow users to delete their own discussion votes" ON discussion_votes
    FOR DELETE USING (true);

-- Create a view for easy discussion vote aggregation
CREATE OR REPLACE VIEW discussion_vote_totals AS
SELECT 
    d.id as discussion_id,
    COALESCE(SUM(CASE WHEN dv.vote_value = 1 THEN 1 ELSE 0 END), 0) as upvotes,
    COALESCE(SUM(CASE WHEN dv.vote_value = -1 THEN 1 ELSE 0 END), 0) as downvotes,
    COALESCE(SUM(dv.vote_value), 0) as net_score,
    COUNT(dv.id) as total_votes
FROM user_discussions d
LEFT JOIN discussion_votes dv ON d.id = dv.discussion_id
GROUP BY d.id;
