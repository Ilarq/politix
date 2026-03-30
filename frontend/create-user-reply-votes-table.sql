o-- SQL commands to create user_discussion_reply_votes table
-- Run this SQL in your Supabase SQL editor

CREATE TABLE IF NOT EXISTS user_discussion_reply_votes (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  reply_id UUID NOT NULL REFERENCES user_discussion_replies(id) ON DELETE CASCADE,
  user_id TEXT NOT NULL,
  vote_type TEXT NOT NULL CHECK (vote_type IN ('upvote', 'downvote')),
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  UNIQUE(reply_id, user_id)
);

-- Create indexes for better performance
CREATE INDEX IF NOT EXISTS idx_user_discussion_reply_votes_reply_id ON user_discussion_reply_votes(reply_id);
CREATE INDEX IF NOT EXISTS idx_user_discussion_reply_votes_user_id ON user_discussion_reply_votes(user_id);
CREATE INDEX IF NOT EXISTS idx_user_discussion_reply_votes_vote_type ON user_discussion_reply_votes(vote_type);

-- Enable RLS (Row Level Security)
ALTER TABLE user_discussion_reply_votes ENABLE ROW LEVEL SECURITY;

-- Create policies for RLS (fixed syntax)
CREATE POLICY "Users can view all reply votes" ON user_discussion_reply_votes
  FOR SELECT USING (true);
  
CREATE POLICY "Users can insert their own reply votes" ON user_discussion_reply_votes
  FOR INSERT WITH CHECK (true);
  
CREATE POLICY "Users can update their own reply votes" ON user_discussion_reply_votes
  FOR UPDATE USING (true);
  
CREATE POLICY "Users can delete their own reply votes" ON user_discussion_reply_votes
  FOR DELETE USING (true);
