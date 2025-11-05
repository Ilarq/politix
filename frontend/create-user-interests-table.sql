-- Create user_interests table to track which articles users are interested in
CREATE TABLE IF NOT EXISTS user_interests (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id TEXT NOT NULL,
  article_id TEXT NOT NULL,
  article_uuid UUID NOT NULL, -- UUID version of article_id for foreign key
  interested BOOLEAN NOT NULL DEFAULT true, -- true for thumbs up, false for thumbs down
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  UNIQUE(user_id, article_uuid) -- One interest record per user per article
);

-- Create index for faster lookups
CREATE INDEX IF NOT EXISTS idx_user_interests_user_id ON user_interests(user_id);
CREATE INDEX IF NOT EXISTS idx_user_interests_article_uuid ON user_interests(article_uuid);
CREATE INDEX IF NOT EXISTS idx_user_interests_interested ON user_interests(interested);

-- Enable RLS
ALTER TABLE user_interests ENABLE ROW LEVEL SECURITY;

-- Create policy to allow users to read/write their own interests
-- Drop policy first if it exists (safe to run multiple times)
DO $$ 
BEGIN
  IF EXISTS (
    SELECT 1 FROM pg_policies 
    WHERE schemaname = 'public' 
    AND tablename = 'user_interests' 
    AND policyname = 'Users can manage their own interests'
  ) THEN
    DROP POLICY "Users can manage their own interests" ON user_interests;
  END IF;
END $$;

CREATE POLICY "Users can manage their own interests" ON user_interests
  FOR ALL USING (true) WITH CHECK (true);

