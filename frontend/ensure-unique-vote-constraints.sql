-- Ensure unique constraints exist on all vote tables
-- Run this in Supabase SQL editor to guarantee one vote per user per entity

-- 1. discussion_votes table (user discussions)
-- Add unique constraint if it doesn't exist
DO $$ 
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint 
        WHERE conname = 'discussion_votes_user_id_discussion_id_key'
    ) THEN
        ALTER TABLE discussion_votes 
        ADD CONSTRAINT discussion_votes_user_id_discussion_id_key 
        UNIQUE (user_id, discussion_id);
    END IF;
END $$;

-- 2. article_votes table (user questions)
-- Add unique constraint if it doesn't exist
DO $$ 
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint 
        WHERE conname = 'article_votes_article_id_user_id_key'
    ) THEN
        ALTER TABLE article_votes 
        ADD CONSTRAINT article_votes_article_id_user_id_key 
        UNIQUE (article_id, user_id);
    END IF;
END $$;

-- 3. user_discussion_reply_votes table (replies)
-- Add unique constraint if it doesn't exist
DO $$ 
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint 
        WHERE conname = 'user_discussion_reply_votes_reply_id_user_id_key'
    ) THEN
        ALTER TABLE user_discussion_reply_votes 
        ADD CONSTRAINT user_discussion_reply_votes_reply_id_user_id_key 
        UNIQUE (reply_id, user_id);
    END IF;
END $$;

-- 4. votes table (articles)
-- Add unique constraint if it doesn't exist
DO $$ 
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint 
        WHERE conname = 'votes_article_id_user_id_key'
    ) THEN
        ALTER TABLE votes 
        ADD CONSTRAINT votes_article_id_user_id_key 
        UNIQUE (article_id, user_id);
    END IF;
END $$;

-- 5. comment_votes table (comments)
-- Add unique constraint if it doesn't exist
DO $$ 
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint 
        WHERE conname = 'comment_votes_comment_id_user_id_key'
    ) THEN
        ALTER TABLE comment_votes 
        ADD CONSTRAINT comment_votes_comment_id_user_id_key 
        UNIQUE (comment_id, user_id);
    END IF;
END $$;

-- Verify constraints exist
SELECT 
    conname as constraint_name,
    conrelid::regclass as table_name,
    pg_get_constraintdef(oid) as constraint_definition
FROM pg_constraint
WHERE conname IN (
    'discussion_votes_user_id_discussion_id_key',
    'article_votes_article_id_user_id_key',
    'user_discussion_reply_votes_reply_id_user_id_key',
    'votes_article_id_user_id_key',
    'comment_votes_comment_id_user_id_key'
)
ORDER BY conname;




