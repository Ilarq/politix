import { NextRequest, NextResponse } from 'next/server';
import { supabase } from '@/lib/supabase';

export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    console.log('Checking RLS policies...');
    
    if (!supabase) {
      return NextResponse.json({ 
        error: 'Supabase not configured'
      }, { status: 500 });
    }
    
    // Test 1: Try to read votes (should work)
    const { data: votes, error: votesError } = await supabase
      .from('votes')
      .select('*')
      .limit(5);
    
    if (votesError) {
      console.error('Votes read error:', votesError);
      return NextResponse.json({ 
        error: 'Cannot read votes', 
        details: votesError
      }, { status: 500 });
    }
    
    // Test 2: Try to insert a vote (might fail due to RLS)
    const testVote = {
      article_id: '00000000-0000-0000-0000-000000000001',
      user_id: 'test-rls-user',
      vote_type: 1
    };
    
    const { data: insertData, error: insertError } = await supabase
      .from('votes')
      .insert(testVote)
      .select();
    
    if (insertError) {
      console.error('Vote insert error:', insertError);
      return NextResponse.json({ 
        error: 'Cannot insert votes due to RLS', 
        details: insertError,
        canRead: true,
        canInsert: false
      }, { status: 500 });
    }
    
    // Test 3: Try to delete the test vote
    if (insertData && insertData.length > 0) {
      await supabase
        .from('votes')
        .delete()
        .eq('id', insertData[0].id);
    }
    
    return NextResponse.json({ 
      success: true, 
      message: 'RLS policies allow voting',
      canRead: true,
      canInsert: true,
      votesCount: votes?.length || 0
    });
    
  } catch (error) {
    return NextResponse.json({ 
      error: 'RLS test failed',
      details: error instanceof Error ? error.message : String(error)
    }, { status: 500 });
  }
}
