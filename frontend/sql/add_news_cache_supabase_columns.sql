-- Run once in Supabase SQL Editor if news-cache logs show missing columns.
-- Safe to re-run: IF NOT EXISTS guards.

ALTER TABLE articles ADD COLUMN IF NOT EXISTS description TEXT;
ALTER TABLE articles ADD COLUMN IF NOT EXISTS image_url TEXT;
ALTER TABLE articles ADD COLUMN IF NOT EXISTS category TEXT DEFAULT 'politics';
ALTER TABLE articles ADD COLUMN IF NOT EXISTS upvotes INTEGER DEFAULT 0;
ALTER TABLE articles ADD COLUMN IF NOT EXISTS downvotes INTEGER DEFAULT 0;
ALTER TABLE articles ADD COLUMN IF NOT EXISTS comments INTEGER DEFAULT 0;

ALTER TABLE news_cache_metadata ADD COLUMN IF NOT EXISTS call_count INTEGER DEFAULT 0;
ALTER TABLE news_cache_metadata ADD COLUMN IF NOT EXISTS window_start_time TIMESTAMPTZ;
ALTER TABLE news_cache_metadata ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ DEFAULT NOW();
    