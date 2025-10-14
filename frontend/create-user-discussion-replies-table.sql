-- Create user_discussion_replies table for storing replies to user discussions
CREATE TABLE IF NOT EXISTS user_discussion_replies (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    discussion_id UUID NOT NULL,
    user_id TEXT NOT NULL,
    content TEXT NOT NULL,
    author TEXT NOT NULL,
    political_affiliation TEXT DEFAULT 'Not Affiliated',
    parent_reply_id UUID REFERENCES user_discussion_replies(id) ON DELETE CASCADE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    upvotes INTEGER DEFAULT 0,
    downvotes INTEGER DEFAULT 0
);

-- Create indexes for better performance
CREATE INDEX IF NOT EXISTS idx_user_discussion_replies_discussion_id ON user_discussion_replies(discussion_id);
CREATE INDEX IF NOT EXISTS idx_user_discussion_replies_parent_reply_id ON user_discussion_replies(parent_reply_id);
CREATE INDEX IF NOT EXISTS idx_user_discussion_replies_created_at ON user_discussion_replies(created_at);
CREATE INDEX IF NOT EXISTS idx_user_discussion_replies_user_id ON user_discussion_replies(user_id);

-- Enable Row Level Security
ALTER TABLE user_discussion_replies ENABLE ROW LEVEL SECURITY;

-- Create policy to allow all operations (since we handle auth in the API)
CREATE POLICY "Allow all operations on user_discussion_replies" ON user_discussion_replies
    FOR ALL USING (true) WITH CHECK (true);
