-- CLEAR ALL DISCUSSIONS AND START FRESH
-- Run this in Supabase SQL editor

-- Delete all existing discussions
DELETE FROM user_discussions;

-- Verify table is empty
SELECT COUNT(*) as remaining_discussions FROM user_discussions;

-- Show table structure
SELECT column_name, data_type, is_nullable, column_default
FROM information_schema.columns 
WHERE table_name = 'user_discussions' 
ORDER BY ordinal_position;
