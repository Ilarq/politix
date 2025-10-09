import { NextResponse } from 'next/server';
import { supabase } from '@/lib/supabase';
import { auth } from '@clerk/nextjs/server';
import { getUserIdFromRequest } from '@/lib/user-id-helper';

export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
  try {
    if (!supabase) {
      return NextResponse.json({
        success: true,
        data: {
          hasVoted: false,
          vote: null,
          lastVoted: null
        }
      });
    }

    // Get user ID from Clerk authentication or request body
    let userId = null;
    try {
      const authResult = await auth();
      userId = authResult?.userId;
      console.log('User approval vote GET - Clerk auth result:', { userId, hasUserId: !!userId });
    } catch (authError) {
      console.log('Clerk auth not available, using fallback approach:', authError);
    }
    
    // If no authenticated user ID, get from URL params (for anonymous users)
    if (!userId) {
      const { searchParams } = new URL(request.url);
      userId = searchParams.get('userId') || 'temp-anonymous-' + Date.now();
      console.log('Using user ID from URL params:', userId);
    }
    
    // Use the special approval-rating article UUID
    const articleId = '00000000-0000-0000-0000-000000000001';

    // Check if user has voted on approval rating
    const { data: userVote } = await supabase
      .from('votes')
      .select('vote_type, created_at')
      .eq('article_id', articleId)
      .eq('user_id', userId)
      .single();

    const userVoteData = {
      hasVoted: !!userVote,
      vote: userVote ? userVote.vote_type : null,
      lastVoted: userVote ? new Date(userVote.created_at) : null
    };

    return NextResponse.json({
      success: true,
      data: userVoteData
    });
  } catch (error) {
    console.error('Error fetching user approval vote:', error);
    return NextResponse.json({ 
      success: false, 
      error: 'Failed to fetch user vote status' 
    }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    if (!supabase) {
      return NextResponse.json({
        success: false,
        error: 'Database not configured'
      }, { status: 500 });
    }

    const body = await request.json();
    const { vote } = body; // 'approve' or 'disapprove'
    
    // Get user ID from Clerk authentication or request body
    let userId = null;
    try {
      const authResult = await auth();
      userId = authResult?.userId;
      console.log('User approval vote GET - Clerk auth result:', { userId, hasUserId: !!userId });
    } catch (authError) {
      console.log('Clerk auth not available, using fallback approach:', authError);
    }
    
    // If no authenticated user ID, get from request body (for anonymous users)
    if (!userId) {
      userId = getUserIdFromRequest(body);
      console.log('Using user ID from request:', userId);
    }
    
    if (vote !== 'approve' && vote !== 'disapprove') {
      return NextResponse.json({
        success: false,
        error: 'Invalid vote type. Must be "approve" or "disapprove"'
      }, { status: 400 });
    }
    
    // Create a UUID-compatible hash for the article ID
    const crypto = require('crypto');
    const hash = crypto.createHash('md5').update('approval-rating').digest('hex');
    const uuidArticleId = `${hash.substring(0, 8)}-${hash.substring(8, 12)}-${hash.substring(12, 16)}-${hash.substring(16, 20)}-${hash.substring(20, 32)}`;
    
    const voteType = vote; // Use 'approve' or 'disapprove' directly

    // Check if user already voted
    const { data: existingVote } = await supabase
      .from('votes')
      .select('*')
      .eq('article_id', uuidArticleId)
      .eq('user_id', userId)
      .single();

    if (existingVote) {
      // Update existing vote
      const { error } = await supabase
        .from('votes')
        .update({ vote_type: voteType })
        .eq('id', existingVote.id);

      if (error) {
        console.error('Error updating user approval vote:', error);
        return NextResponse.json({ error: 'Failed to update vote' }, { status: 500 });
      }
    } else {
      // Create new vote
      const { error } = await supabase
        .from('votes')
        .insert({
          article_id: uuidArticleId,
          user_id: userId,
          vote_type: voteType
        });

      if (error) {
        console.error('Error creating user approval vote:', error);
        return NextResponse.json({ error: 'Failed to create vote' }, { status: 500 });
      }
    }
    
    return NextResponse.json({
      success: true,
      message: 'Vote recorded successfully',
      data: {
        hasVoted: true,
        vote: vote,
        lastVoted: new Date()
      }
    });
  } catch (error) {
    console.error('Error in user approval vote API:', error);
    return NextResponse.json({ 
      success: false, 
      error: 'Failed to record vote' 
    }, { status: 500 });
  }
}

