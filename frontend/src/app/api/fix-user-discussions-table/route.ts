import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const supabaseKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;
const supabase = createClient(supabaseUrl, supabaseKey);

export async function GET(request: NextRequest) {
  try {
    if (!supabase) {
      return NextResponse.json({ error: 'Database not configured' }, { status: 500 });
    }

    console.log('Starting comprehensive user_discussions table fix...');

    // First, let's see what's in the table
    const { data: existingDiscussions, error: fetchError } = await supabase
      .from('user_discussions')
      .select('*');

    if (fetchError) {
      console.error('Error fetching existing discussions:', fetchError);
      return NextResponse.json({ error: 'Failed to fetch existing discussions' }, { status: 500 });
    }

    console.log(`Found ${existingDiscussions?.length || 0} existing discussions`);

    // If there are existing discussions without user_id, update them
    if (existingDiscussions && existingDiscussions.length > 0) {
      const discussionsWithoutUserId = existingDiscussions.filter(d => !d.user_id);
      
      if (discussionsWithoutUserId.length > 0) {
        console.log(`Found ${discussionsWithoutUserId.length} discussions without user_id, updating them...`);
        
        // Update all discussions without user_id to have a placeholder
        const { error: updateError } = await supabase
          .from('user_discussions')
          .update({ user_id: 'legacy-user' })
          .is('user_id', null);

        if (updateError) {
          console.error('Error updating discussions with user_id:', updateError);
          return NextResponse.json({ error: 'Failed to update existing discussions' }, { status: 500 });
        }

        console.log('Successfully updated existing discussions with user_id');
      }
    }

    // Now try to create a test discussion
    const testDiscussion = {
      id: `test-disc-${Date.now()}`,
      user_id: 'test-user-123',
      title: 'Test Discussion',
      content: 'This is a test discussion',
      article_id: 'test-article-123',
      type: 'test',
      author: 'Test User',
      created_at: new Date().toISOString(),
      upvotes: 0,
      downvotes: 0,
      comment_count: 0,
      top_comment: null
    };

    console.log('Attempting to create test discussion...');
    const { data: savedDiscussion, error: insertError } = await supabase
      .from('user_discussions')
      .insert([testDiscussion])
      .select()
      .single();

    if (insertError) {
      console.error('Error creating test discussion:', insertError);
      return NextResponse.json({ 
        error: 'Failed to create test discussion',
        details: insertError.message,
        code: insertError.code
      }, { status: 500 });
    }

    console.log('Successfully created test discussion:', savedDiscussion);

    // Clean up the test discussion
    const { error: deleteError } = await supabase
      .from('user_discussions')
      .delete()
      .eq('id', testDiscussion.id);

    if (deleteError) {
      console.error('Error cleaning up test discussion:', deleteError);
    }

    return NextResponse.json({ 
      success: true, 
      message: 'User discussions table is working correctly',
      testDiscussion: savedDiscussion
    });
  } catch (error) {
    console.error('Error during user discussions table fix:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
