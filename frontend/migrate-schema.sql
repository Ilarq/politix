-- Migration to change article_id from UUID to TEXT
-- This allows us to use string IDs from the news API

-- First, drop the foreign key constraints
ALTER TABLE votes DROP CONSTRAINT IF EXISTS votes_article_id_fkey;
ALTER TABLE comments DROP CONSTRAINT IF EXISTS comments_article_id_fkey;

-- Change the articles.id column from UUID to TEXT
ALTER TABLE articles ALTER COLUMN id TYPE TEXT;

-- Change the votes.article_id column from UUID to TEXT
ALTER TABLE votes ALTER COLUMN article_id TYPE TEXT;

-- Change the comments.article_id column from UUID to TEXT
ALTER TABLE comments ALTER COLUMN article_id TYPE TEXT;

-- Recreate the foreign key constraints
ALTER TABLE votes ADD CONSTRAINT votes_article_id_fkey 
  FOREIGN KEY (article_id) REFERENCES articles(id) ON DELETE CASCADE;

ALTER TABLE comments ADD CONSTRAINT comments_article_id_fkey 
  FOREIGN KEY (article_id) REFERENCES articles(id) ON DELETE CASCADE;

-- Update the indexes
DROP INDEX IF EXISTS idx_votes_article_id;
DROP INDEX IF EXISTS idx_comments_article_id;
CREATE INDEX idx_votes_article_id ON votes(article_id);
CREATE INDEX idx_comments_article_id ON comments(article_id);

