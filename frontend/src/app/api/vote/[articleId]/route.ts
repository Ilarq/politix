import { NextRequest, NextResponse } from 'next/server';
import { voteStorage } from '@/lib/vote-storage';
import { createClient } from '@supabase/supabase-js';
import { auth } from '@clerk/nextjs/server';
import { getUserIdFromRequest } from '@/lib/user-id-helper';
import { xpAwardActivity, isClerkUserId } from '@/lib/server-xp';
import { apiDebugEnabled } from '@/lib/server-debug';

export const dynamic = 'force-dynamic';

export async function GET(
  request: NextRequest,
  { params }: { params: { articleId: string } }
) {
  try {
    const { articleId } = params;
    
    // Get user ID from Clerk authentication or request body
    let userId = null;
    try {
      const authResult = await auth();
      userId = authResult?.userId;
    } catch (authError) {
      // Silent error handling
    }
    
    // If no authenticated user ID, get from URL params (for anonymous users)
    if (!userId) {
      const { searchParams } = new URL(request.url);
      userId = searchParams.get('userId') || 'anonymous-user-default';
    }
    
    // Get vote data from storage with user context
    let voteData = await voteStorage.get(articleId, userId);

    // If no votes exist, seed default fake votes once to ensure baseline counts
    // TEMPORARILY DISABLED: Auto-seeding fake votes for articles
    // Articles will now appear with 0-0 votes
    // if (voteData.totalVotes === 0 && articleId) {
    //   try {
    //     const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;
    //     const supabaseKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;
    //     const supabase = createClient(supabaseUrl, supabaseKey);

    //     const upvotesToSeed = Math.floor(Math.random() * 21) + 10; // 10-30
    //     const downvotesToSeed = Math.floor(Math.random() * 11); // 0-10

    //     const upvoteRows = Array.from({ length: upvotesToSeed }, (_, i) => ({
    //       article_id: articleId,
    //       user_id: `fake-auto-${articleId.substring(0, 8)}-u-${i}`,
    //       vote_value: 1
    //     }));
    //     const downvoteRows = Array.from({ length: downvotesToSeed }, (_, i) => ({
    //       article_id: articleId,
    //       user_id: `fake-auto-${articleId.substring(0, 8)}-d-${i}`,
    //       vote_value: -1
    //     }));

    //     if (upvoteRows.length > 0) {
    //       await supabase.from('article_votes').insert(upvoteRows);
    //     }
    //     if (downvoteRows.length > 0) {
    //       await supabase.from('article_votes').insert(downvoteRows);
    //     }

    //     // Re-fetch after seeding
    //     voteData = await voteStorage.get(articleId, userId);
    //   } catch (seedError) {
    //     // If seeding fails, continue returning zero instead of erroring out
    //   }
    // }
    
    const voteCounts = {
      upvotes: voteData.upvotes,
      downvotes: voteData.downvotes,
      totalVotes: voteData.totalVotes,
      netScore: voteData.netScore,
      userVote: voteData.userVote, // 1 for upvote, -1 for downvote, null for no vote
      lastUpdated: new Date(),
      votePercentage: voteData.totalVotes > 0 
        ? Math.round((voteData.upvotes / voteData.totalVotes) * 100) 
        : 0
    };
    
    return NextResponse.json({ success: true, ...voteCounts });
  } catch (error) {
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

export async function POST(
  request: NextRequest,
  { params }: { params: { articleId: string } }
) {
  try {
    const { articleId } = params;
    const body = await request.json();
    
    // Handle different vote type formats
    let voteType = null;
    if (body.voteType === 'upvote') {
      voteType = 'upvote';
    } else if (body.voteType === 'downvote') {
      voteType = 'downvote';
    } else if (body.vote === 'upvote') {
      voteType = 'upvote';
    } else if (body.vote === 'downvote') {
      voteType = 'downvote';
    } else if (body.value === 1) {
      voteType = 'upvote';
    } else if (body.value === -1) {
      voteType = 'downvote';
    }
    
    if (!voteType) {
      return NextResponse.json({ error: 'Invalid vote type' }, { status: 400 });
    }
    
    // Get user ID from Clerk authentication FIRST
    // CRITICAL: Never use request body userId if user is authenticated
    // This ensures votes are unique per account, not per device
    let userId = null;
    try {
      const authResult = await auth();
      userId = authResult?.userId;
    } catch (authError) {
      // Silent error handling
    }
    
    // Only use request body userId if user is NOT authenticated (anonymous users only)
    // This prevents cross-account vote contamination
    if (!userId) {
      userId = getUserIdFromRequest(body);
    }
    
    // Ensure we have a valid user ID
    if (!userId) {
      return NextResponse.json({ error: 'User ID required' }, { status: 400 });
    }

    const before = await voteStorage.get(articleId, userId);
    const prevVote = before.userVote; // 1 | -1 | null

    // Use shared vote storage with actual user ID
    const updatedVotes = await voteStorage.vote(articleId, userId, voteType as 'upvote' | 'downvote');
    
    const voteCounts = {
      upvotes: updatedVotes.upvotes,
      downvotes: updatedVotes.downvotes,
      totalVotes: updatedVotes.totalVotes,
      netScore: updatedVotes.netScore,
      userVote: updatedVotes.userVote, // 1 for upvote, -1 for downvote, null for no vote
      lastUpdated: new Date(),
      votePercentage: updatedVotes.totalVotes > 0 
        ? Math.round((updatedVotes.upvotes / updatedVotes.totalVotes) * 100) 
        : 0
    };

    // News articles have no Clerk author — award the voter a small amount when their vote state changes to active
    const afterVal = updatedVotes.userVote;
    const willAwardXp =
      isClerkUserId(userId) &&
      afterVal !== null &&
      prevVote !== afterVal;
    if (willAwardXp) {
      await xpAwardActivity(userId, 'CAST_VOTE');
    }

    if (apiDebugEnabled()) {
      console.log('[api/vote] article vote', {
        articleId,
        userId,
        prevVote,
        afterVal,
        xpAwarded: willAwardXp,
      });
    }

    return NextResponse.json({ success: true, ...voteCounts });
  } catch (error) {
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}