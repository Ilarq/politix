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
    
    console.log('Comment vote test:', { commentId, userId, voteType });
    
    if (!supabase) {
      return NextResponse.json({ error: 'Supabase not configured' }, { status: 500 });
    }
    
    const commentUuid = generateDeterministicUUID(commentId);
    console.log('Generated UUID:', commentUuid);
    
    // Try to insert vote directly
    const { data, error } = await supabase
      .from('votes')
      .insert({
        article_id: commentUuid,
        user_id: userId,
        vote_type: voteType
      })
      .select();
    
    if (error) {
      console.error('Insert error:', error);
      return NextResponse.json({ 
        error: 'Failed to insert vote', 
        details: error,
        success: false 
      }, { status: 500 });
    }
    
    console.log('Vote inserted successfully:', data);
    
    return NextResponse.json({ 
      success: true, 
      message: 'Vote inserted successfully',
      data: data
    });
    
  } catch (error) {
    console.error('Comment vote test error:', error);
    return NextResponse.json({ 
      error: 'Internal server error',
      details: error instanceof Error ? error.message : String(error)
    }, { status: 500 });
  }
}
