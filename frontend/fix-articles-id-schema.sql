-- Fix articles table to support both UUID and non-UUID IDs
-- This allows search results with string IDs to be stored alongside regular articles

-- First, drop foreign key constraints that reference articles.id
ALTER TABLE votes DROP CONSTRAINT IF EXISTS votes_article_id_fkey;
ALTER TABLE comments DROP CONSTRAINT IF EXISTS comments_article_id_fkey;

-- Change articles.id from UUID to TEXT
ALTER TABLE articles ALTER COLUMN id TYPE TEXT;

-- Recreate foreign key constraints with TEXT type
ALTER TABLE votes ADD CONSTRAINT votes_article_id_fkey 
  FOREIGN KEY (article_id) REFERENCES articles(id) ON DELETE CASCADE;

ALTER TABLE comments ADD CONSTRAINT comments_article_id_fkey 
  FOREIGN KEY (article_id) REFERENCES articles(id) ON DELETE CASCADE;

-- Update any existing UUIDs to keep them as strings
-- This preserves existing data while allowing new string IDs
