-- Clear all comments and replies from the database
-- This script deletes all comment-related data to start fresh

-- Step 1: Delete all comment votes first (they have foreign key to comments)
-- This will cascade delete when we delete comments, but doing it explicitly is safer
DELETE FROM comment_votes;

-- Step 2: Delete all comments (including replies, since replies are comments with parent_id)
-- The CASCADE will handle comment_votes, but we already deleted them above
DELETE FROM comments;

-- Verify deletion
SELECT 
  (SELECT COUNT(*) FROM comments) as remaining_comments,
  (SELECT COUNT(*) FROM comment_votes) as remaining_comment_votes;






