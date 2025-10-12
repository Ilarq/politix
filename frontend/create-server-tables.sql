-- CREATE ALL SERVER-SIDE TABLES FOR POLITIX
-- Run this in Supabase SQL editor

-- Enable UUID extension
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- 1. USER PREFERENCES TABLE
CREATE TABLE IF NOT EXISTS user_preferences (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id TEXT NOT NULL,
    key TEXT NOT NULL,
    value TEXT NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    UNIQUE(user_id, key)
);

-- 2. ARTICLE VOTES TABLE
CREATE TABLE IF NOT EXISTS article_votes (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id TEXT NOT NULL,
    article_id TEXT NOT NULL,
    vote_value INTEGER NOT NULL CHECK (vote_value IN (-1, 0, 1)), -- -1 downvote, 0 neutral, 1 upvote
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    UNIQUE(user_id, article_id)
);

-- 3. COMMENT VOTES TABLE
CREATE TABLE IF NOT EXISTS comment_votes (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id TEXT NOT NULL,
    comment_id TEXT NOT NULL,
    vote_value INTEGER NOT NULL CHECK (vote_value IN (-1, 0, 1)), -- -1 downvote, 0 neutral, 1 upvote
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    UNIQUE(user_id, comment_id)
);

-- 4. USER SESSIONS TABLE
CREATE TABLE IF NOT EXISTS user_sessions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    session_id TEXT NOT NULL UNIQUE,
    user_id TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    last_activity TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    expires_at TIMESTAMP WITH TIME ZONE DEFAULT (NOW() + INTERVAL '30 days')
);

-- 5. DISCUSSION PARTICIPANTS TABLE (for tracking who joined which discussions)
CREATE TABLE IF NOT EXISTS discussion_participants (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id TEXT NOT NULL,
    discussion_id TEXT NOT NULL,
    joined_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    UNIQUE(user_id, discussion_id)
);

-- 6. PINNED DISCUSSIONS TABLE
CREATE TABLE IF NOT EXISTS pinned_discussions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id TEXT NOT NULL,
    discussion_id TEXT NOT NULL,
    pinned_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    UNIQUE(user_id, discussion_id)
);

-- 7. USER FEEDBACK TABLE
CREATE TABLE IF NOT EXISTS user_feedback (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id TEXT,
    feedback_type TEXT NOT NULL,
    content TEXT NOT NULL,
    rating INTEGER CHECK (rating >= 1 AND rating <= 5),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- 8. SEARCH HISTORY TABLE
CREATE TABLE IF NOT EXISTS search_history (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id TEXT,
    query TEXT NOT NULL,
    results_count INTEGER DEFAULT 0,
    searched_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- 9. DEBATE PARTICIPANTS TABLE
CREATE TABLE IF NOT EXISTS debate_participants (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id TEXT NOT NULL,
    debate_id TEXT NOT NULL,
    role TEXT NOT NULL CHECK (role IN ('debater', 'observer')),
    joined_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    UNIQUE(user_id, debate_id)
);

-- 10. STOCK WATCHLIST TABLE
CREATE TABLE IF NOT EXISTS stock_watchlist (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id TEXT NOT NULL,
    symbol TEXT NOT NULL,
    added_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    UNIQUE(user_id, symbol)
);

-- Create indexes for better performance
CREATE INDEX IF NOT EXISTS idx_user_preferences_user_id ON user_preferences(user_id);
CREATE INDEX IF NOT EXISTS idx_article_votes_user_id ON article_votes(user_id);
CREATE INDEX IF NOT EXISTS idx_article_votes_article_id ON article_votes(article_id);
CREATE INDEX IF NOT EXISTS idx_comment_votes_user_id ON comment_votes(user_id);
CREATE INDEX IF NOT EXISTS idx_comment_votes_comment_id ON comment_votes(comment_id);
CREATE INDEX IF NOT EXISTS idx_user_sessions_session_id ON user_sessions(session_id);
CREATE INDEX IF NOT EXISTS idx_user_sessions_user_id ON user_sessions(user_id);
CREATE INDEX IF NOT EXISTS idx_discussion_participants_user_id ON discussion_participants(user_id);
CREATE INDEX IF NOT EXISTS idx_discussion_participants_discussion_id ON discussion_participants(discussion_id);
CREATE INDEX IF NOT EXISTS idx_pinned_discussions_user_id ON pinned_discussions(user_id);
CREATE INDEX IF NOT EXISTS idx_pinned_discussions_discussion_id ON pinned_discussions(discussion_id);
CREATE INDEX IF NOT EXISTS idx_user_feedback_user_id ON user_feedback(user_id);
CREATE INDEX IF NOT EXISTS idx_search_history_user_id ON search_history(user_id);
CREATE INDEX IF NOT EXISTS idx_debate_participants_user_id ON debate_participants(user_id);
CREATE INDEX IF NOT EXISTS idx_debate_participants_debate_id ON debate_participants(debate_id);
CREATE INDEX IF NOT EXISTS idx_stock_watchlist_user_id ON stock_watchlist(user_id);

-- Enable Row Level Security
ALTER TABLE user_preferences ENABLE ROW LEVEL SECURITY;
ALTER TABLE article_votes ENABLE ROW LEVEL SECURITY;
ALTER TABLE comment_votes ENABLE ROW LEVEL SECURITY;
ALTER TABLE user_sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE discussion_participants ENABLE ROW LEVEL SECURITY;
ALTER TABLE pinned_discussions ENABLE ROW LEVEL SECURITY;
ALTER TABLE user_feedback ENABLE ROW LEVEL SECURITY;
ALTER TABLE search_history ENABLE ROW LEVEL SECURITY;
ALTER TABLE debate_participants ENABLE ROW LEVEL SECURITY;
ALTER TABLE stock_watchlist ENABLE ROW LEVEL SECURITY;

-- Create policies to allow all operations (since we handle auth in the API)
-- Drop existing policies first to avoid conflicts
DROP POLICY IF EXISTS "Allow all operations on user_preferences" ON user_preferences;
DROP POLICY IF EXISTS "Allow all operations on article_votes" ON article_votes;
DROP POLICY IF EXISTS "Allow all operations on comment_votes" ON comment_votes;
DROP POLICY IF EXISTS "Allow all operations on user_sessions" ON user_sessions;
DROP POLICY IF EXISTS "Allow all operations on discussion_participants" ON discussion_participants;
DROP POLICY IF EXISTS "Allow all operations on pinned_discussions" ON pinned_discussions;
DROP POLICY IF EXISTS "Allow all operations on user_feedback" ON user_feedback;
DROP POLICY IF EXISTS "Allow all operations on search_history" ON search_history;
DROP POLICY IF EXISTS "Allow all operations on debate_participants" ON debate_participants;
DROP POLICY IF EXISTS "Allow all operations on stock_watchlist" ON stock_watchlist;

-- Create new policies
CREATE POLICY "Allow all operations on user_preferences" ON user_preferences FOR ALL USING (true) WITH CHECK (true);
CREATE POLICY "Allow all operations on article_votes" ON article_votes FOR ALL USING (true) WITH CHECK (true);
CREATE POLICY "Allow all operations on comment_votes" ON comment_votes FOR ALL USING (true) WITH CHECK (true);
CREATE POLICY "Allow all operations on user_sessions" ON user_sessions FOR ALL USING (true) WITH CHECK (true);
CREATE POLICY "Allow all operations on discussion_participants" ON discussion_participants FOR ALL USING (true) WITH CHECK (true);
CREATE POLICY "Allow all operations on pinned_discussions" ON pinned_discussions FOR ALL USING (true) WITH CHECK (true);
CREATE POLICY "Allow all operations on user_feedback" ON user_feedback FOR ALL USING (true) WITH CHECK (true);
CREATE POLICY "Allow all operations on search_history" ON search_history FOR ALL USING (true) WITH CHECK (true);
CREATE POLICY "Allow all operations on debate_participants" ON debate_participants FOR ALL USING (true) WITH CHECK (true);
CREATE POLICY "Allow all operations on stock_watchlist" ON stock_watchlist FOR ALL USING (true) WITH CHECK (true);

-- Verify tables were created
SELECT table_name, column_name, data_type, is_nullable
FROM information_schema.columns 
WHERE table_name IN (
    'user_preferences', 'article_votes', 'comment_votes', 'user_sessions',
    'discussion_participants', 'pinned_discussions', 'user_feedback',
    'search_history', 'debate_participants', 'stock_watchlist'
)
ORDER BY table_name, ordinal_position;
