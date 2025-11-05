-- Create table to store global news cache metadata
-- This ensures all users see the same countdown timer

CREATE TABLE IF NOT EXISTS news_cache_metadata (
  id TEXT PRIMARY KEY DEFAULT 'global',
  last_fetch_time TIMESTAMP WITH TIME ZONE,
  next_fetch_time TIMESTAMP WITH TIME ZONE,
  call_count INTEGER DEFAULT 0,
  window_start_time TIMESTAMP WITH TIME ZONE,
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Enable Row Level Security
ALTER TABLE news_cache_metadata ENABLE ROW LEVEL SECURITY;

-- Create policy to allow all operations (this is global metadata)
DROP POLICY IF EXISTS "Allow all operations on news_cache_metadata" ON news_cache_metadata;
CREATE POLICY "Allow all operations on news_cache_metadata" ON news_cache_metadata
    FOR ALL USING (true) WITH CHECK (true);

-- Grant permissions
GRANT SELECT, INSERT, UPDATE, DELETE ON news_cache_metadata TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON news_cache_metadata TO anon;

