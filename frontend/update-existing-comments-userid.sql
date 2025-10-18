-- Update existing comments to have user_id based on author name
-- This script will update comments that have null user_id but have author names

-- First, let's see what comments we have with null user_id
SELECT id, author, user_id, created_at 
FROM comments 
WHERE user_id IS NULL 
ORDER BY created_at DESC 
LIMIT 10;

-- Update comments where author matches known users
-- Update comments by 'buntiy' to have a consistent user_id
UPDATE comments 
SET user_id = 'user_33fkz44UV8GuvOL2CDfOkoYLv2l'
WHERE user_id IS NULL 
AND author = 'buntiy';

-- Update comments by 'daniel' to have a consistent user_id  
UPDATE comments 
SET user_id = 'user_33fkz44UV8GuvOL2CDfOkoYLv2l'
WHERE user_id IS NULL 
AND author = 'daniel';

-- Update comments by 'biden' to have a consistent user_id
UPDATE comments 
SET user_id = 'user_biden_anonymous'
WHERE user_id IS NULL 
AND author = 'biden';

-- Update comments by 'Test User' to have a consistent user_id
UPDATE comments 
SET user_id = 'user_test_anonymous'
WHERE user_id IS NULL 
AND author = 'Test User';

-- Update comments with political affiliation suffixes
UPDATE comments 
SET user_id = 'user_33fkz44UV8GuvOL2CDfOkoYLv2l'
WHERE user_id IS NULL 
AND (author LIKE 'buntiy%' OR author LIKE 'daniel%');

UPDATE comments 
SET user_id = 'user_biden_anonymous'
WHERE user_id IS NULL 
AND author LIKE 'biden%';

UPDATE comments 
SET user_id = 'user_test_anonymous'
WHERE user_id IS NULL 
AND author LIKE 'Test User%';

-- Check the results
SELECT id, author, user_id, created_at 
FROM comments 
WHERE user_id IS NOT NULL 
ORDER BY created_at DESC 
LIMIT 10;
