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

    console.log('Creating article_details table...');

    // Create the table
    const { error: createError } = await supabase.rpc('exec_sql', {
      sql: `
        CREATE TABLE IF NOT EXISTS article_details (
            id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
            article_id TEXT NOT NULL UNIQUE,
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
        
        CREATE INDEX IF NOT EXISTS idx_article_details_article_id ON article_details(article_id);
        
        ALTER TABLE article_details ENABLE ROW LEVEL SECURITY;
        
        CREATE POLICY IF NOT EXISTS "Anyone can read article details" ON article_details
            FOR SELECT USING (true);
            
        CREATE POLICY IF NOT EXISTS "Authenticated users can manage article details" ON article_details
            FOR ALL USING (auth.role() = 'authenticated');
      `
    });

    if (createError) {
      console.error('Error creating article_details table:', createError);
      return NextResponse.json({
        success: false,
        error: 'Failed to create article_details table',
        details: createError.message
      }, { status: 500 });
    }

    console.log('Successfully created article_details table');

    return NextResponse.json({
      success: true,
      message: 'Article details table created successfully'
    });

  } catch (error) {
    console.error('Error in create-article-details-table API:', error);
    return NextResponse.json({
      success: false,
      error: 'Internal server error',
      details: error instanceof Error ? error.message : 'Unknown error'
    }, { status: 500 });
  }
}
