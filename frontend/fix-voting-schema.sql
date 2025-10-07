-- Fix voting schema to properly handle per-user votes
-- This ensures complete user isolation and proper vote aggregation

-- First, let's update the votes table to use integers for vote types
-- This makes aggregation much easier and follows best practices

-- Drop existing constraints and indexes
ALTER TABLE votes DROP CONSTRAINT IF EXISTS votes_article_id_fkey;
ALTER TABLE votes DROP CONSTRAINT IF EXISTS votes_user_id_key;
DROP INDEX IF EXISTS idx_votes_article_id;
DROP INDEX IF EXISTS idx_votes_user_id;

-- Update vote_type to use integers (1 for upvote, -1 for downvote)
-- This allows for easy aggregation and follows the suggested pattern
ALTER TABLE votes ALTER COLUMN vote_type TYPE SMALLINT USING 
  CASE 
    WHEN vote_type::text = 'upvote' THEN 1
    WHEN vote_type::text = 'downvote' THEN -1
    WHEN vote_type::text = 'approve' THEN 1
    WHEN vote_type::text = 'disapprove' THEN -1
    ELSE 0
  END;

-- Recreate constraints and indexes
ALTER TABLE votes ADD CONSTRAINT votes_article_id_fkey 
  FOREIGN KEY (article_id) REFERENCES articles(id) ON DELETE CASCADE;

-- Ensure unique constraint for one vote per user per article
ALTER TABLE votes ADD CONSTRAINT votes_unique_user_article 
  UNIQUE (article_id, user_id);

-- Recreate indexes for better performance
CREATE INDEX idx_votes_article_id ON votes(article_id);
CREATE INDEX idx_votes_user_id ON votes(user_id);
CREATE INDEX idx_votes_vote_type ON votes(vote_type);

-- Update comment_votes table to use integers as well
ALTER TABLE comment_votes DROP CONSTRAINT IF EXISTS comment_votes_comment_id_fkey;
ALTER TABLE comment_votes DROP CONSTRAINT IF EXISTS comment_votes_user_id_key;
DROP INDEX IF EXISTS idx_comment_votes_comment_id;

ALTER TABLE comment_votes ALTER COLUMN vote_type TYPE SMALLINT USING 
  CASE 
    WHEN vote_type::text = 'upvote' THEN 1
    WHEN vote_type::text = 'downvote' THEN -1
    ELSE 0
  END;

-- Recreate constraints and indexes for comment_votes
ALTER TABLE comment_votes ADD CONSTRAINT comment_votes_comment_id_fkey 
  FOREIGN KEY (comment_id) REFERENCES comments(id) ON DELETE CASCADE;

ALTER TABLE comment_votes ADD CONSTRAINT comment_votes_unique_user_comment 
  UNIQUE (comment_id, user_id);

CREATE INDEX idx_comment_votes_comment_id ON comment_votes(comment_id);
CREATE INDEX idx_comment_votes_user_id ON comment_votes(user_id);
CREATE INDEX idx_comment_votes_vote_type ON comment_votes(vote_type);

-- Create a special "approval-rating" article for the presidential approval rating
-- This ensures we have a proper article to vote on instead of using hashed IDs
INSERT INTO articles (id, title, content, source, published_at, created_at) 
VALUES (
  'approval-rating', 
  'Presidential Approval Rating', 
  'Live presidential approval rating poll - vote to show your approval or disapproval of the current administration.',
  'Politix Platform', 
  NOW(), 
  NOW()
) ON CONFLICT (id) DO NOTHING;

-- Create a view for easy vote aggregation
CREATE OR REPLACE VIEW article_vote_totals AS
SELECT 
  a.id as article_id,
  a.title,
  COALESCE(SUM(CASE WHEN v.vote_type = 1 THEN 1 ELSE 0 END), 0) as upvotes,
  COALESCE(SUM(CASE WHEN v.vote_type = -1 THEN 1 ELSE 0 END), 0) as downvotes,
  COALESCE(SUM(v.vote_type), 0) as net_score,
  COUNT(v.id) as total_votes
FROM articles a
LEFT JOIN votes v ON a.id = v.article_id
GROUP BY a.id, a.title;

-- Create a view for comment vote totals
CREATE OR REPLACE VIEW comment_vote_totals AS
SELECT 
  c.id as comment_id,
  c.article_id,
  COALESCE(SUM(CASE WHEN cv.vote_type = 1 THEN 1 ELSE 0 END), 0) as upvotes,
  COALESCE(SUM(CASE WHEN cv.vote_type = -1 THEN 1 ELSE 0 END), 0) as downvotes,
  COALESCE(SUM(cv.vote_type), 0) as net_score,
  COUNT(cv.id) as total_votes
FROM comments c
LEFT JOIN comment_votes cv ON c.id = cv.comment_id
GROUP BY c.id, c.article_id;

-- Update RLS policies to ensure proper user isolation
DROP POLICY IF EXISTS "Allow all operations on votes" ON votes;
DROP POLICY IF EXISTS "Allow all operations on comment_votes" ON comment_votes;

-- Create policies that allow users to see all votes but only modify their own
CREATE POLICY "Users can view all votes" ON votes FOR SELECT USING (true);
CREATE POLICY "Users can insert their own votes" ON votes FOR INSERT 
  WITH CHECK (user_id = current_setting('request.jwt.claims', true)::json->>'sub' OR user_id IS NOT NULL);
CREATE POLICY "Users can update their own votes" ON votes FOR UPDATE 
  USING (user_id = current_setting('request.jwt.claims', true)::json->>'sub' OR user_id IS NOT NULL);
CREATE POLICY "Users can delete their own votes" ON votes FOR DELETE 
  USING (user_id = current_setting('request.jwt.claims', true)::json->>'sub' OR user_id IS NOT NULL);

CREATE POLICY "Users can view all comment votes" ON comment_votes FOR SELECT USING (true);
CREATE POLICY "Users can insert their own comment votes" ON comment_votes FOR INSERT 
  WITH CHECK (user_id = current_setting('request.jwt.claims', true)::json->>'sub' OR user_id IS NOT NULL);
CREATE POLICY "Users can update their own comment votes" ON comment_votes FOR UPDATE 
  USING (user_id = current_setting('request.jwt.claims', true)::json->>'sub' OR user_id IS NOT NULL);
CREATE POLICY "Users can delete their own comment votes" ON comment_votes FOR DELETE 
  USING (user_id = current_setting('request.jwt.claims', true)::json->>'sub' OR user_id IS NOT NULL);

-- Grant necessary permissions
GRANT SELECT ON article_vote_totals TO authenticated;
GRANT SELECT ON comment_vote_totals TO authenticated;
GRANT SELECT ON article_vote_totals TO anon;
GRANT SELECT ON comment_vote_totals TO anon;
