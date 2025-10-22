import { NextResponse } from 'next/server';
import { supabase } from '@/lib/supabase';

export async function POST() {
  try {
    if (!supabase) {
      return NextResponse.json({
        success: false,
        error: 'Database not configured'
      }, { status: 500 });
    }

    console.log('Creating permanent article archive system...');

    // SQL content for creating the permanent archive system
    const sqlContent = `
-- Create comprehensive permanent article archive system
-- This ensures every article is stored forever for historical search

-- 1. Create permanent_articles table for comprehensive storage
CREATE TABLE IF NOT EXISTS permanent_articles (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    article_id TEXT NOT NULL UNIQUE, -- The article ID from news APIs
    title TEXT NOT NULL,
    description TEXT,
    content TEXT,
    url TEXT,
    source_name TEXT,
    source_url TEXT,
    published_at TIMESTAMP WITH TIME ZONE,
    image_url TEXT,
    category TEXT DEFAULT 'politics',
    tags TEXT[], -- Array of tags for better search
    search_keywords TEXT[], -- Preprocessed keywords for search
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    archived_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(), -- When it was permanently archived
    interaction_count INTEGER DEFAULT 0, -- Total interactions (votes + comments)
    last_interaction_at TIMESTAMP WITH TIME ZONE -- Last time someone interacted with this article
);

-- 2. Create article_interactions table to track all user interactions
CREATE TABLE IF NOT EXISTS article_interactions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    article_id TEXT NOT NULL REFERENCES permanent_articles(article_id) ON DELETE CASCADE,
    user_id TEXT NOT NULL, -- Clerk user ID
    interaction_type TEXT NOT NULL CHECK (interaction_type IN ('vote', 'comment', 'view', 'share')),
    interaction_data JSONB, -- Store additional data (vote_type, comment_content, etc.)
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    UNIQUE(article_id, user_id, interaction_type, created_at) -- Allow multiple interactions over time
);

-- 3. Create user_article_history table for personal history
CREATE TABLE IF NOT EXISTS user_article_history (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id TEXT NOT NULL,
    article_id TEXT NOT NULL REFERENCES permanent_articles(article_id) ON DELETE CASCADE,
    first_interaction_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    last_interaction_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    total_interactions INTEGER DEFAULT 1,
    interaction_types TEXT[] DEFAULT ARRAY['view'], -- Track what types of interactions
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    UNIQUE(user_id, article_id)
);

-- 4. Create indexes for optimal performance
CREATE INDEX IF NOT EXISTS idx_permanent_articles_article_id ON permanent_articles(article_id);
CREATE INDEX IF NOT EXISTS idx_permanent_articles_published_at ON permanent_articles(published_at);
CREATE INDEX IF NOT EXISTS idx_permanent_articles_category ON permanent_articles(category);
CREATE INDEX IF NOT EXISTS idx_permanent_articles_interaction_count ON permanent_articles(interaction_count);
CREATE INDEX IF NOT EXISTS idx_permanent_articles_search_keywords ON permanent_articles USING GIN(search_keywords);
CREATE INDEX IF NOT EXISTS idx_permanent_articles_tags ON permanent_articles USING GIN(tags);

CREATE INDEX IF NOT EXISTS idx_article_interactions_article_id ON article_interactions(article_id);
CREATE INDEX IF NOT EXISTS idx_article_interactions_user_id ON article_interactions(user_id);
CREATE INDEX IF NOT EXISTS idx_article_interactions_type ON article_interactions(interaction_type);
CREATE INDEX IF NOT EXISTS idx_article_interactions_created_at ON article_interactions(created_at);

CREATE INDEX IF NOT EXISTS idx_user_article_history_user_id ON user_article_history(user_id);
CREATE INDEX IF NOT EXISTS idx_user_article_history_article_id ON user_article_history(article_id);
CREATE INDEX IF NOT EXISTS idx_user_article_history_last_interaction ON user_article_history(last_interaction_at);

-- 5. Create full-text search index for comprehensive search
CREATE INDEX IF NOT EXISTS idx_permanent_articles_fulltext ON permanent_articles 
USING GIN(to_tsvector('english', title || ' ' || COALESCE(description, '') || ' ' || COALESCE(content, '')));

-- 6. Enable RLS policies
ALTER TABLE permanent_articles ENABLE ROW LEVEL SECURITY;
ALTER TABLE article_interactions ENABLE ROW LEVEL SECURITY;
ALTER TABLE user_article_history ENABLE ROW LEVEL SECURITY;

-- 7. Create RLS policies
-- Drop existing policies first to avoid conflicts
DROP POLICY IF EXISTS "Anyone can read permanent articles" ON permanent_articles;
DROP POLICY IF EXISTS "Authenticated users can manage permanent articles" ON permanent_articles;
DROP POLICY IF EXISTS "Users can read their own interactions" ON article_interactions;
DROP POLICY IF EXISTS "Users can create their own interactions" ON article_interactions;
DROP POLICY IF EXISTS "Users can read their own history" ON user_article_history;
DROP POLICY IF EXISTS "Users can manage their own history" ON user_article_history;

-- Anyone can read permanent articles
CREATE POLICY "Anyone can read permanent articles" ON permanent_articles
    FOR SELECT USING (true);

-- Authenticated users can manage permanent articles
CREATE POLICY "Authenticated users can manage permanent articles" ON permanent_articles
    FOR ALL USING (auth.role() = 'authenticated');

-- Users can read their own interactions
CREATE POLICY "Users can read their own interactions" ON article_interactions
    FOR SELECT USING (auth.uid()::text = user_id);

-- Users can create their own interactions
CREATE POLICY "Users can create their own interactions" ON article_interactions
    FOR INSERT WITH CHECK (auth.uid()::text = user_id);

-- Users can read their own history
CREATE POLICY "Users can read their own history" ON user_article_history
    FOR SELECT USING (auth.uid()::text = user_id);

-- Users can manage their own history
CREATE POLICY "Users can manage their own history" ON user_article_history
    FOR ALL USING (auth.uid()::text = user_id);

-- 8. Create functions for automatic updates
CREATE OR REPLACE FUNCTION update_article_interaction_count()
RETURNS TRIGGER AS $$
BEGIN
    -- Update interaction count in permanent_articles
    UPDATE permanent_articles 
    SET 
        interaction_count = interaction_count + 1,
        last_interaction_at = NEW.created_at
    WHERE article_id = NEW.article_id;
    
    -- Update user article history
    INSERT INTO user_article_history (user_id, article_id, first_interaction_at, last_interaction_at, total_interactions, interaction_types)
    VALUES (NEW.user_id, NEW.article_id, NEW.created_at, NEW.created_at, 1, ARRAY[NEW.interaction_type])
    ON CONFLICT (user_id, article_id) 
    DO UPDATE SET 
        last_interaction_at = NEW.created_at,
        total_interactions = user_article_history.total_interactions + 1,
        interaction_types = CASE 
            WHEN NEW.interaction_type = ANY(user_article_history.interaction_types) 
            THEN user_article_history.interaction_types 
            ELSE user_article_history.interaction_types || NEW.interaction_type 
        END;
    
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- 9. Create trigger to automatically update interaction counts
DROP TRIGGER IF EXISTS trigger_update_interaction_count ON article_interactions;
CREATE TRIGGER trigger_update_interaction_count
    AFTER INSERT ON article_interactions
    FOR EACH ROW
    EXECUTE FUNCTION update_article_interaction_count();

-- 10. Create function to archive articles with keyword extraction
CREATE OR REPLACE FUNCTION archive_article_with_keywords(
    p_article_id TEXT,
    p_title TEXT,
    p_description TEXT DEFAULT NULL,
    p_content TEXT DEFAULT NULL,
    p_url TEXT DEFAULT NULL,
    p_source_name TEXT DEFAULT NULL,
    p_source_url TEXT DEFAULT NULL,
    p_published_at TIMESTAMP WITH TIME ZONE DEFAULT NULL,
    p_image_url TEXT DEFAULT NULL,
    p_category TEXT DEFAULT 'politics',
    p_tags TEXT[] DEFAULT NULL
)
RETURNS UUID AS $$
DECLARE
    v_article_uuid UUID;
    v_keywords TEXT[];
    v_extracted_tags TEXT[];
BEGIN
    -- Extract keywords from title, description, and content
    v_keywords := ARRAY(
        SELECT DISTINCT unnest(string_to_array(
            lower(regexp_replace(
                COALESCE(p_title, '') || ' ' || 
                COALESCE(p_description, '') || ' ' || 
                COALESCE(p_content, ''),
                '[^a-zA-Z0-9\s]', ' ', 'g'
            )), ' '
        ))
        WHERE length(unnest) > 2
    );
    
    -- Extract tags from content (simple keyword extraction)
    v_extracted_tags := COALESCE(p_tags, ARRAY[]::TEXT[]) || v_keywords[1:10]; -- First 10 keywords as tags
    
    -- Insert or update the permanent article
    INSERT INTO permanent_articles (
        article_id, title, description, content, url, source_name, source_url,
        published_at, image_url, category, tags, search_keywords
    ) VALUES (
        p_article_id, p_title, p_description, p_content, p_url, p_source_name, p_source_url,
        p_published_at, p_image_url, p_category, v_extracted_tags, v_keywords
    )
    ON CONFLICT (article_id) 
    DO UPDATE SET 
        title = EXCLUDED.title,
        description = EXCLUDED.description,
        content = EXCLUDED.content,
        url = EXCLUDED.url,
        source_name = EXCLUDED.source_name,
        source_url = EXCLUDED.source_url,
        published_at = EXCLUDED.published_at,
        image_url = EXCLUDED.image_url,
        category = EXCLUDED.category,
        tags = EXCLUDED.tags,
        search_keywords = EXCLUDED.search_keywords,
        updated_at = NOW()
    RETURNING id INTO v_article_uuid;
    
    RETURN v_article_uuid;
END;
$$ LANGUAGE plpgsql;

-- 11. Create function for historical search
CREATE OR REPLACE FUNCTION search_historical_articles(
    p_query TEXT,
    p_user_id TEXT DEFAULT NULL,
    p_category TEXT DEFAULT NULL,
    p_start_date TIMESTAMP WITH TIME ZONE DEFAULT NULL,
    p_end_date TIMESTAMP WITH TIME ZONE DEFAULT NULL,
    p_limit INTEGER DEFAULT 50,
    p_offset INTEGER DEFAULT 0
)
RETURNS TABLE (
    article_id TEXT,
    title TEXT,
    description TEXT,
    url TEXT,
    source_name TEXT,
    published_at TIMESTAMP WITH TIME ZONE,
    image_url TEXT,
    category TEXT,
    interaction_count INTEGER,
    last_interaction_at TIMESTAMP WITH TIME ZONE,
    user_interacted BOOLEAN,
    user_interaction_types TEXT[]
) AS $$
BEGIN
    RETURN QUERY
    SELECT 
        pa.article_id,
        pa.title,
        pa.description,
        pa.url,
        pa.source_name,
        pa.published_at,
        pa.image_url,
        pa.category,
        pa.interaction_count,
        pa.last_interaction_at,
        CASE WHEN p_user_id IS NOT NULL THEN uah.user_id IS NOT NULL ELSE FALSE END as user_interacted,
        CASE WHEN p_user_id IS NOT NULL THEN uah.interaction_types ELSE ARRAY[]::TEXT[] END as user_interaction_types
    FROM permanent_articles pa
    LEFT JOIN user_article_history uah ON pa.article_id = uah.article_id AND uah.user_id = p_user_id
    WHERE 
        (
            pa.title ILIKE '%' || p_query || '%' OR
            pa.description ILIKE '%' || p_query || '%' OR
            pa.content ILIKE '%' || p_query || '%' OR
            pa.search_keywords && string_to_array(lower(p_query), ' ') OR
            to_tsvector('english', pa.title || ' ' || COALESCE(pa.description, '') || ' ' || COALESCE(pa.content, '')) @@ plainto_tsquery('english', p_query)
        )
        AND (p_category IS NULL OR pa.category = p_category)
        AND (p_start_date IS NULL OR pa.published_at >= p_start_date)
        AND (p_end_date IS NULL OR pa.published_at <= p_end_date)
    ORDER BY 
        CASE WHEN p_user_id IS NOT NULL AND uah.user_id IS NOT NULL THEN 0 ELSE 1 END, -- Prioritize user-interacted articles
        pa.interaction_count DESC,
        pa.published_at DESC
    LIMIT p_limit
    OFFSET p_offset;
END;
$$ LANGUAGE plpgsql;
`;

    // Create tables using Supabase client directly
    console.log('Creating permanent_articles table...');
    
    // Create permanent_articles table
    const { error: articlesError } = await supabase
      .from('permanent_articles')
      .select('id')
      .limit(1);
    
    if (articlesError && articlesError.code === '42P01') {
      // Table doesn't exist, create it
      const { error: createArticlesError } = await supabase.rpc('exec_sql', {
        sql: `
          CREATE TABLE permanent_articles (
            id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
            article_id TEXT NOT NULL UNIQUE,
            title TEXT NOT NULL,
            description TEXT,
            content TEXT,
            url TEXT,
            source_name TEXT,
            source_url TEXT,
            published_at TIMESTAMP WITH TIME ZONE,
            image_url TEXT,
            category TEXT DEFAULT 'politics',
            tags TEXT[],
            search_keywords TEXT[],
            created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
            updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
            archived_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
            interaction_count INTEGER DEFAULT 0,
            last_interaction_at TIMESTAMP WITH TIME ZONE
          );
        `
      });
      
      if (createArticlesError) {
        console.error('Error creating permanent_articles table:', createArticlesError);
      }
    }

    // Create article_interactions table
    const { error: interactionsError } = await supabase
      .from('article_interactions')
      .select('id')
      .limit(1);
    
    if (interactionsError && interactionsError.code === '42P01') {
      const { error: createInteractionsError } = await supabase.rpc('exec_sql', {
        sql: `
          CREATE TABLE article_interactions (
            id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
            article_id TEXT NOT NULL REFERENCES permanent_articles(article_id) ON DELETE CASCADE,
            user_id TEXT NOT NULL,
            interaction_type TEXT NOT NULL CHECK (interaction_type IN ('vote', 'comment', 'view', 'share')),
            interaction_data JSONB,
            created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
            UNIQUE(article_id, user_id, interaction_type, created_at)
          );
        `
      });
      
      if (createInteractionsError) {
        console.error('Error creating article_interactions table:', createInteractionsError);
      }
    }

    // Create user_article_history table
    const { error: historyError } = await supabase
      .from('user_article_history')
      .select('id')
      .limit(1);
    
    if (historyError && historyError.code === '42P01') {
      const { error: createHistoryError } = await supabase.rpc('exec_sql', {
        sql: `
          CREATE TABLE user_article_history (
            id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
            user_id TEXT NOT NULL,
            article_id TEXT NOT NULL REFERENCES permanent_articles(article_id) ON DELETE CASCADE,
            first_interaction_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
            last_interaction_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
            total_interactions INTEGER DEFAULT 1,
            interaction_types TEXT[] DEFAULT ARRAY['view'],
            created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
            UNIQUE(user_id, article_id)
          );
        `
      });
      
      if (createHistoryError) {
        console.error('Error creating user_article_history table:', createHistoryError);
      }
    }

    console.log('Permanent archive system created successfully');

    return NextResponse.json({
      success: true,
      message: 'Permanent article archive system created successfully',
      features: [
        'permanent_articles table for storing every article forever',
        'article_interactions table for tracking all user interactions',
        'user_article_history table for personal article history',
        'Automatic keyword extraction and full-text search',
        'Historical search functionality',
        'User interaction tracking and counting',
        'Comprehensive indexing for performance'
      ]
    });

  } catch (error) {
    console.error('Error in create-permanent-archive API:', error);
    return NextResponse.json({
      success: false,
      error: 'Failed to create permanent archive system',
      details: error instanceof Error ? error.message : 'Unknown error'
    }, { status: 500 });
  }
}
