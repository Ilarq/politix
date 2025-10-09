import { NextRequest, NextResponse } from 'next/server';
import { supabase } from '@/lib/supabase';
import crypto from 'crypto';

export const dynamic = 'force-dynamic';

// Generate a deterministic UUID from a string
function generateDeterministicUUID(input: string): string {
  const hash = crypto.createHash('md5').update(input).digest('hex');
  return `${hash.substring(0, 8)}-${hash.substring(8, 12)}-4${hash.substring(12, 15)}-8${hash.substring(15, 18)}-${hash.substring(18, 30)}`;
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { commentId, userId, voteType } = body;
    
    console.log('Direct comment vote test:', { commentId, userId, voteType });
    
    if (!supabase) {
      return NextResponse.json({ error: 'Supabase not configured' }, { status: 500 });
    }
    
    const commentUuid = generateDeterministicUUID(commentId);
    console.log('Generated UUID:', commentUuid);
    
    // First, try to create the article
    const { data: articleData, error: articleError } = await supabase
      .from('articles')
      .upsert({
        id: commentUuid,
        title: `Comment Article ${commentId}`,
        content: `Article for comment ${commentId}`,
        source: 'Politix Platform',
        published_at: new Date().toISOString(),
        created_at: new Date().toISOString()
      })
      .select();
    
    if (articleError) {
      console.error('Article upsert error:', articleError);
      return NextResponse.json({ 
        error: 'Failed to create article', 
        details: articleError,
        success: false 
      }, { status: 500 });
    }
    
    console.log('Article created:', articleData);
    
    // Now try to insert the vote
    const { data: voteData, error: voteError } = await supabase
      .from('votes')
      .insert({
        article_id: commentUuid,
        user_id: userId,
        vote_type: voteType
      })
      .select();
    
    if (voteError) {
      console.error('Vote insert error:', voteError);
      return NextResponse.json({ 
        error: 'Failed to insert vote', 
        details: voteError,
        success: false 
      }, { status: 500 });
    }
    
    console.log('Vote inserted:', voteData);
    
    // Fetch all votes for this comment
    const { data: allVotes, error: fetchError } = await supabase
      .from('votes')
      .select('*')
      .eq('article_id', commentUuid);
    
    if (fetchError) {
      console.error('Fetch votes error:', fetchError);
      return NextResponse.json({ 
        error: 'Failed to fetch votes', 
        details: fetchError,
        success: false 
      }, { status: 500 });
    }
    
    console.log('All votes for comment:', allVotes);
    
    return NextResponse.json({ 
      success: true, 
      message: 'Direct vote test completed',
      data: {
        commentUuid,
        articleData,
        voteData,
        allVotes,
        voteCount: allVotes?.length || 0
      }
    });
    
  } catch (error) {
    console.error('Direct comment vote test error:', error);
    return NextResponse.json({ 
      error: 'Internal server error',
      details: error instanceof Error ? error.message : String(error)
    }, { status: 500 });
  }
}
