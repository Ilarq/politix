import { NextResponse } from 'next/server';
import { supabase } from '@/lib/supabase';

export async function POST() {
  try {
    if (!supabase) {
      return NextResponse.json({ 
        error: 'Supabase not configured' 
      }, { status: 500 });
    }

    console.log('Starting articles table ID type fix...');

    // First, check current table structure
    const { data: tableInfo, error: tableError } = await supabase
      .rpc('exec_sql', { 
        sql: `
          SELECT column_name, data_type, is_nullable 
          FROM information_schema.columns 
          WHERE table_name = 'articles' AND column_name = 'id'
        ` 
      });

    if (tableError) {
      console.log('Could not check table structure via RPC, trying alternative approach...');
      
      // Try to insert a test article with string ID to see the error
      const { error: testError } = await supabase
        .from('articles')
        .insert({
          id: 'test-string-id-123',
          title: 'Test Article',
          content: 'Test content',
          source: 'Test Source',
          published_at: new Date().toISOString()
        });

      if (testError && testError.message.includes('invalid input syntax for type uuid')) {
        console.log('Confirmed: articles.id is still UUID type');
        
        // Try to fix this by dropping and recreating the table
        console.log('Attempting to fix articles table schema...');
        
        // First, backup existing data
        const { data: existingArticles, error: backupError } = await supabase
          .from('articles')
          .select('*');

        if (backupError) {
          console.log('Could not backup existing articles:', backupError);
        } else {
          console.log(`Found ${existingArticles?.length || 0} existing articles to backup`);
        }

        // Try to alter the column type
        const { error: alterError } = await supabase
          .rpc('exec_sql', { 
            sql: `
              -- Drop foreign key constraints first
              ALTER TABLE votes DROP CONSTRAINT IF EXISTS votes_article_id_fkey;
              ALTER TABLE comments DROP CONSTRAINT IF EXISTS comments_article_id_fkey;
              
              -- Change articles.id to TEXT
              ALTER TABLE articles ALTER COLUMN id TYPE TEXT;
              
              -- Change votes.article_id to TEXT
              ALTER TABLE votes ALTER COLUMN article_id TYPE TEXT;
              
              -- Change comments.article_id to TEXT
              ALTER TABLE comments ALTER COLUMN article_id TYPE TEXT;
              
              -- Recreate foreign key constraints
              ALTER TABLE votes ADD CONSTRAINT votes_article_id_fkey 
                FOREIGN KEY (article_id) REFERENCES articles(id) ON DELETE CASCADE;
              
              ALTER TABLE comments ADD CONSTRAINT comments_article_id_fkey 
                FOREIGN KEY (article_id) REFERENCES articles(id) ON DELETE CASCADE;
            ` 
          });

        if (alterError) {
          console.log('Could not alter table via RPC:', alterError);
          
          // Try a different approach - create a new table with correct schema
          console.log('Attempting to create new articles table with correct schema...');
          
          const { error: createError } = await supabase
            .rpc('exec_sql', { 
              sql: `
                -- Create new articles table with TEXT id
                CREATE TABLE articles_new (
                  id TEXT PRIMARY KEY,
                  title TEXT NOT NULL,
                  content TEXT,
                  source TEXT,
                  url TEXT,
                  published_at TIMESTAMP WITH TIME ZONE,
                  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
                );
                
                -- Copy data from old table (if any)
                INSERT INTO articles_new (id, title, content, source, url, published_at, created_at)
                SELECT 
                  COALESCE(id::text, 'unknown-' || gen_random_uuid()::text),
                  title,
                  content,
                  source,
                  url,
                  published_at,
                  created_at
                FROM articles;
                
                -- Drop old table
                DROP TABLE articles CASCADE;
                
                -- Rename new table
                ALTER TABLE articles_new RENAME TO articles;
                
                -- Recreate indexes
                CREATE INDEX idx_articles_id ON articles(id);
                CREATE INDEX idx_articles_published_at ON articles(published_at);
              ` 
            });

          if (createError) {
            console.log('Could not create new table via RPC:', createError);
            return NextResponse.json({ 
              error: 'Could not fix articles table schema',
              details: createError,
              suggestion: 'Manual database schema update required'
            }, { status: 500 });
          }
        }
      }
    }

    // Test the fix by trying to insert a string ID article
    const { error: testInsertError } = await supabase
      .from('articles')
      .upsert({
        id: 'newsTEST123456789',
        title: 'Test Article with String ID',
        content: 'This is a test article to verify string IDs work',
        source: 'Test Source',
        url: 'https://example.com',
        published_at: new Date().toISOString()
      });

    if (testInsertError) {
      console.log('Still having issues with string IDs:', testInsertError);
      return NextResponse.json({ 
        error: 'Articles table still does not support string IDs',
        details: testInsertError,
        suggestion: 'Manual database schema update required'
      }, { status: 500 });
    }

    console.log('Successfully inserted test article with string ID');

    // Clean up test article
    await supabase
      .from('articles')
      .delete()
      .eq('id', 'newsTEST123456789');

    return NextResponse.json({
      success: true,
      message: 'Articles table schema fixed - now supports string IDs',
      testResult: 'Successfully inserted and deleted test article with string ID'
    });

  } catch (error) {
    console.error('Error fixing articles table schema:', error);
    return NextResponse.json({ 
      error: 'Failed to fix articles table schema',
      details: error instanceof Error ? error.message : 'Unknown error'
    }, { status: 500 });
  }
}
