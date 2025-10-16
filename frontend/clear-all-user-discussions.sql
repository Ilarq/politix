-- SQL commands to completely clear all user discussions and start fresh
-- Run these commands in your Supabase SQL editor

-- 1. Delete all user discussions
DELETE FROM user_discussions;

-- 2. Delete all user discussion replies (if they exist)
DELETE FROM user_discussion_replies;

-- 3. Reset the sequence (if using auto-increment)
-- Note: This might not be needed if using UUIDs, but included for completeness
-- ALTER SEQUENCE user_discussions_id_seq RESTART WITH 1;

-- 4. Verify the tables are empty
SELECT COUNT(*) as user_discussions_count FROM user_discussions;
SELECT COUNT(*) as user_discussion_replies_count FROM user_discussion_replies;

-- 5. Optional: If you want to also clear other related tables
-- DELETE FROM discussions;
-- DELETE FROM comments;
-- DELETE FROM article_votes;
-- DELETE FROM comment_votes;
