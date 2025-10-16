-- Create table to store article details for voted articles
-- This ensures we can display real titles even when articles are no longer in the news API

CREATE TABLE IF NOT EXISTS article_details (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    article_id TEXT NOT NULL UNIQUE, -- The article ID from the news API (e.g., newsF20332FF83060A9C)
    title TEXT NOT NULL,
    description TEXT,
    url TEXT,
    source_name TEXT,
    published_at TIMESTAMP WITH TIME ZONE,
    image_url TEXT,
    category TEXT DEFAULT 'politics',
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Create index for faster lookups
CREATE INDEX IF NOT EXISTS idx_article_details_article_id ON article_details(article_id);

-- Add RLS policies
ALTER TABLE article_details ENABLE ROW LEVEL SECURITY;

-- Allow everyone to read article details
CREATE POLICY "Anyone can read article details" ON article_details
    FOR SELECT USING (true);

-- Allow authenticated users to insert/update article details
CREATE POLICY "Authenticated users can manage article details" ON article_details
    FOR ALL USING (auth.role() = 'authenticated');
