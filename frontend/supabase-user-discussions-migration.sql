-- Create user_discussions table
CREATE TABLE IF NOT EXISTS user_discussions (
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

-- Create index for faster queries
CREATE INDEX IF NOT EXISTS idx_user_discussions_user_id ON user_discussions(user_id);
CREATE INDEX IF NOT EXISTS idx_user_discussions_article_id ON user_discussions(article_id);
CREATE INDEX IF NOT EXISTS idx_user_discussions_created_at ON user_discussions(created_at DESC);

-- Enable Row Level Security
ALTER TABLE user_discussions ENABLE ROW LEVEL SECURITY;

-- Create policy to allow all operations (since we don't have user authentication working yet)
CREATE POLICY "Allow all operations on user_discussions" ON user_discussions
    FOR ALL USING (true) WITH CHECK (true);
