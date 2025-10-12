import { NextRequest, NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabase-admin';

export async function POST(request: NextRequest) {
  try {
    console.log('Starting articles schema fix...');
    
    if (!supabaseAdmin) {
      return NextResponse.json({ 
        error: 'Supabase admin not configured',
        debug: {
          hasUrl: !!process.env.NEXT_PUBLIC_SUPABASE_URL,
          hasServiceKey: !!process.env.SUPABASE_SERVICE_ROLE_KEY
        }
      }, { status: 500 });
    }
    
    // Step 1: Drop the view that depends on articles.id
    console.log('Dropping article_vote_totals view...');
    
    try {
      await supabaseAdmin.rpc('exec_sql', {
        sql: 'DROP VIEW IF EXISTS article_vote_totals;'
      });
      console.log('Successfully dropped article_vote_totals view');
    } catch (error) {
      console.log('Error dropping view (may not exist):', error);
    }
    
    // Step 2: Drop foreign key constraints
    console.log('Dropping foreign key constraints...');
    
    try {
      await supabaseAdmin.rpc('exec_sql', {
        sql: 'ALTER TABLE votes DROP CONSTRAINT IF EXISTS votes_article_id_fkey;'
      });
    } catch (error) {
      console.log('Error dropping votes constraint (may not exist):', error);
    }
    
    try {
      await supabaseAdmin.rpc('exec_sql', {
        sql: 'ALTER TABLE comments DROP CONSTRAINT IF EXISTS comments_article_id_fkey;'
      });
    } catch (error) {
      console.log('Error dropping comments constraint (may not exist):', error);
    }
    
    // Step 3: Change articles.id from UUID to TEXT
    console.log('Changing articles.id from UUID to TEXT...');
    
    try {
      await supabaseAdmin.rpc('exec_sql', {
        sql: 'ALTER TABLE articles ALTER COLUMN id TYPE TEXT;'
      });
      console.log('Successfully changed articles.id to TEXT');
    } catch (error) {
      console.error('Error changing articles.id type:', error);
      return NextResponse.json({ 
        error: 'Failed to change articles.id type', 
        details: error 
      }, { status: 500 });
    }
    
    // Step 4: Recreate foreign key constraints
    console.log('Recreating foreign key constraints...');
    
    try {
      await supabaseAdmin.rpc('exec_sql', {
        sql: 'ALTER TABLE votes ADD CONSTRAINT votes_article_id_fkey FOREIGN KEY (article_id) REFERENCES articles(id) ON DELETE CASCADE;'
      });
      console.log('Successfully recreated votes foreign key');
    } catch (error) {
      console.error('Error recreating votes constraint:', error);
    }
    
    try {
      await supabaseAdmin.rpc('exec_sql', {
        sql: 'ALTER TABLE comments ADD CONSTRAINT comments_article_id_fkey FOREIGN KEY (article_id) REFERENCES articles(id) ON DELETE CASCADE;'
      });
      console.log('Successfully recreated comments foreign key');
    } catch (error) {
      console.error('Error recreating comments constraint:', error);
    }
    
    // Step 5: Recreate the article_vote_totals view
    console.log('Recreating article_vote_totals view...');
    
    try {
      await supabaseAdmin.rpc('exec_sql', {
        sql: `
          CREATE VIEW article_vote_totals AS
          SELECT 
            a.id,
            a.title,
            a.content,
            a.source,
            a.url,
            a.published_at,
            a.created_at,
            COALESCE(SUM(CASE WHEN av.vote_value = 1 THEN 1 ELSE 0 END), 0) as upvotes,
            COALESCE(SUM(CASE WHEN av.vote_value = -1 THEN 1 ELSE 0 END), 0) as downvotes,
            COALESCE(SUM(CASE WHEN av.vote_value = 1 THEN 1 ELSE 0 END), 0) - 
            COALESCE(SUM(CASE WHEN av.vote_value = -1 THEN 1 ELSE 0 END), 0) as net_votes
          FROM articles a
          LEFT JOIN article_votes av ON a.id = av.article_id
          GROUP BY a.id, a.title, a.content, a.source, a.url, a.published_at, a.created_at;
        `
      });
      console.log('Successfully recreated article_vote_totals view');
    } catch (error) {
      console.error('Error recreating view:', error);
      return NextResponse.json({ 
        error: 'Failed to recreate view', 
        details: error 
      }, { status: 500 });
    }
    
    // Step 6: Test the fix by trying to insert a search result
    console.log('Testing the fix with a sample search result...');
    
    const testArticle = {
      id: 'newsTEST123456789',
      title: 'Test Article for Schema Fix',
      content: 'This is a test article to verify the schema fix works',
      source: 'Test Source',
      url: 'https://example.com/test',
      published_at: new Date().toISOString()
    };
    
    try {
      const { data, error } = await supabaseAdmin
        .from('articles')
        .upsert(testArticle);
      
      if (error) {
        console.error('Error inserting test article:', error);
        return NextResponse.json({ 
          error: 'Failed to insert test article', 
          details: error 
        }, { status: 500 });
      }
      
      console.log('Successfully inserted test article:', data);
      
      // Clean up test article
      await supabaseAdmin
        .from('articles')
        .delete()
        .eq('id', 'newsTEST123456789');
      
      console.log('Cleaned up test article');
      
    } catch (error) {
      console.error('Error testing the fix:', error);
      return NextResponse.json({ 
        error: 'Failed to test the fix', 
        details: error 
      }, { status: 500 });
    }
    
    return NextResponse.json({ 
      success: true, 
      message: 'Articles schema successfully updated to support TEXT IDs' 
    });
    
  } catch (error) {
    console.error('Error in articles schema fix:', error);
    return NextResponse.json({ 
      error: 'Failed to fix articles schema', 
      details: error 
    }, { status: 500 });
  }
}
