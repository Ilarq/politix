-- Fix discussion types in user_discussions table
-- This migration updates existing discussions to have proper types

-- First, let's see what types currently exist
SELECT type, COUNT(*) as count 
FROM user_discussions 
GROUP BY type 
ORDER BY count DESC;

-- Update discussions that have article_id to be type 'user' (article discussions)
UPDATE user_discussions 
SET type = 'user' 
WHERE article_id IS NOT NULL 
  AND (type IS NULL OR type = 'general' OR type = '');

-- Update discussions that don't have article_id to be type 'user_question' (user questions)
UPDATE user_discussions 
SET type = 'user_question' 
WHERE article_id IS NULL 
  AND (type IS NULL OR type = 'general' OR type = '');

-- Set default type for any remaining null values
UPDATE user_discussions 
SET type = 'user_question' 
WHERE type IS NULL;

-- Verify the changes
SELECT type, COUNT(*) as count 
FROM user_discussions 
GROUP BY type 
ORDER BY count DESC;

-- Show sample of each type
SELECT 'user_question' as discussion_type, id, title, article_id, type 
FROM user_discussions 
WHERE type = 'user_question' 
LIMIT 5;

SELECT 'user' as discussion_type, id, title, article_id, type 
FROM user_discussions 
WHERE type = 'user' 
LIMIT 5;
