import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
);

export async function POST(request: NextRequest) {
  try {
    console.log('=== CLEARING ALL USER DISCUSSIONS ===');
    
    // Clear user_discussions table
    const { error: discussionsError } = await supabase
      .from('user_discussions')
      .delete()
      .gte('created_at', '1900-01-01'); // Delete all rows
    
    if (discussionsError) {
      console.error('Error clearing user_discussions:', discussionsError);
      return NextResponse.json({ 
        success: false, 
        error: 'Failed to clear user_discussions',
        details: discussionsError.message 
      }, { status: 500 });
    }
    
    // Clear user_discussion_replies table (if it exists)
    const { error: repliesError } = await supabase
      .from('user_discussion_replies')
      .delete()
      .gte('created_at', '1900-01-01'); // Delete all rows
    
    if (repliesError) {
      console.log('Note: user_discussion_replies table might not exist:', repliesError.message);
    }
    
    // Verify tables are empty
    const { data: discussionsCount } = await supabase
      .from('user_discussions')
      .select('id', { count: 'exact', head: true });
    
    const { data: repliesCount } = await supabase
      .from('user_discussion_replies')
      .select('id', { count: 'exact', head: true });
    
    console.log('Successfully cleared all user discussions');
    console.log('Remaining discussions:', discussionsCount?.length || 0);
    console.log('Remaining replies:', repliesCount?.length || 0);
    
    return NextResponse.json({ 
      success: true, 
      message: 'All user discussions cleared successfully',
      remainingDiscussions: discussionsCount?.length || 0,
      remainingReplies: repliesCount?.length || 0
    });
    
  } catch (error) {
    console.error('Error clearing discussions:', error);
    return NextResponse.json({ 
      success: false, 
      error: 'Failed to clear discussions',
      details: error instanceof Error ? error.message : 'Unknown error'
    }, { status: 500 });
  }
}
