-- Clear all seeded comments and their votes
-- This script will:
-- 1. Delete all comments from the comments table
-- 2. Delete all comment votes
-- 3. Delete all discussion reply votes
-- 4. Delete all user discussion replies

BEGIN;

-- Delete all comment votes
DELETE FROM comment_votes;

-- Delete all comments (this will cascade delete replies if foreign keys are set up)
DELETE FROM comments;

-- Delete all user discussion reply votes
DELETE FROM user_discussion_reply_votes;

-- Delete all user discussion replies
DELETE FROM user_discussion_replies;

-- Optional: Reset vote counts on discussions (set to 0)
-- Uncomment if you want to reset discussion votes too
-- UPDATE user_discussions SET upvotes = 0, downvotes = 0;

COMMIT;

-- Verify deletion (run these to check)
-- SELECT COUNT(*) FROM comments;
-- SELECT COUNT(*) FROM comment_votes;
-- SELECT COUNT(*) FROM user_discussion_replies;
-- SELECT COUNT(*) FROM user_discussion_reply_votes;






