import { NextResponse } from 'next/server';
import { supabase } from '@/lib/supabase';

export async function POST() {
  try {
    if (!supabase) {
      return NextResponse.json({ error: 'Database not configured' }, { status: 500 });
    }

    console.log('Starting database migration...');

    // Step 1: Drop foreign key constraints
    console.log('Dropping foreign key constraints...');
    await supabase.rpc('exec', { sql: 'ALTER TABLE votes DROP CONSTRAINT IF EXISTS votes_article_id_fkey;' });
    await supabase.rpc('exec', { sql: 'ALTER TABLE comments DROP CONSTRAINT IF EXISTS comments_article_id_fkey;' });

    // Step 2: Change column types
    console.log('Changing column types...');
    await supabase.rpc('exec', { sql: 'ALTER TABLE articles ALTER COLUMN id TYPE TEXT;' });
    await supabase.rpc('exec', { sql: 'ALTER TABLE votes ALTER COLUMN article_id TYPE TEXT;' });
    await supabase.rpc('exec', { sql: 'ALTER TABLE comments ALTER COLUMN article_id TYPE TEXT;' });

    // Step 3: Recreate foreign key constraints
    console.log('Recreating foreign key constraints...');
    await supabase.rpc('exec', { sql: 'ALTER TABLE votes ADD CONSTRAINT votes_article_id_fkey FOREIGN KEY (article_id) REFERENCES articles(id) ON DELETE CASCADE;' });
    await supabase.rpc('exec', { sql: 'ALTER TABLE comments ADD CONSTRAINT comments_article_id_fkey FOREIGN KEY (article_id) REFERENCES articles(id) ON DELETE CASCADE;' });

    // Step 4: Update indexes
    console.log('Updating indexes...');
    await supabase.rpc('exec', { sql: 'DROP INDEX IF EXISTS idx_votes_article_id;' });
    await supabase.rpc('exec', { sql: 'DROP INDEX IF EXISTS idx_comments_article_id;' });
    await supabase.rpc('exec', { sql: 'CREATE INDEX idx_votes_article_id ON votes(article_id);' });
    await supabase.rpc('exec', { sql: 'CREATE INDEX idx_comments_article_id ON comments(article_id);' });

    console.log('Database migration completed successfully!');

    return NextResponse.json({
      success: true,
      message: 'Database migration completed successfully!',
      changes: [
        'Changed articles.id from UUID to TEXT',
        'Changed votes.article_id from UUID to TEXT', 
        'Changed comments.article_id from UUID to TEXT',
        'Updated foreign key constraints',
        'Updated indexes'
      ]
    });

  } catch (error) {
    console.error('Migration error:', error);
    return NextResponse.json({
      success: false,
      error: 'Migration failed',
      details: error instanceof Error ? error.message : 'Unknown error'
    }, { status: 500 });
  }
}

