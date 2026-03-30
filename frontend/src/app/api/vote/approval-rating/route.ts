import { NextResponse, NextRequest } from 'next/server';
import { supabase } from '@/lib/supabase';
import { auth, getAuth } from '@clerk/nextjs/server';
import { getUserIdFromRequest } from '@/lib/user-id-helper';
import { xpAwardActivity, isClerkUserId } from '@/lib/server-xp';

export async function GET() {
  try {
    if (!supabase) {
      return NextResponse.json({
        success: true,
        data: {
          approve: 0,
          disapprove: 0,
          percentage: 0,
          totalVotes: 0,
          lastUpdated: new Date()
        }
      });
    }

    // Use the special approval-rating article UUID
    const articleId = '00000000-0000-0000-0000-000000000001';
    
    const { data: votesData, error } = await supabase
      .from('votes')
      .select('vote_type, user_id')
      .eq('article_id', articleId);

    if (error) {
      return NextResponse.json({
        success: true,
        data: {
          approve: 0,
          disapprove: 0,
          percentage: 0,
          totalVotes: 0,
          lastUpdated: new Date()
        }
      });
    }

    // Filter out fake votes (votes with user_id starting with 'fake-')
    const realVotes = votesData?.filter(v => !v.user_id?.startsWith('fake-')) || [];
    
    // Calculate totals from real votes only (excluding fake votes)
    const approve = realVotes.filter(v => v.vote_type === 1).length || 0;
    const disapprove = realVotes.filter(v => v.vote_type === -1).length || 0;
    const totalVotes = approve + disapprove;
    const percentage = totalVotes > 0 ? Math.round((approve / totalVotes) * 100) : 0;

    const currentApproval = {
      approve,
      disapprove,
      percentage,
      totalVotes,
      lastUpdated: new Date()
    };

    return NextResponse.json({
      success: true,
      data: currentApproval
    });
  } catch (error) {
    return NextResponse.json({ 
      success: false, 
      error: 'Failed to fetch approval rating' 
    }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    if (!supabase) {
      return NextResponse.json({
        success: false,
        error: 'Database not configured'
      }, { status: 500 });
    }

    // First, let's check the Authorization header
    const authHeader = request.headers.get('authorization');
    const body = await request.json();
    const { vote, userId: frontendUserId, isToggleOff } = body; // 'approve', 'disapprove', or null
    
    // Get user ID from Clerk authentication - require authentication
    let userId = null;
    
    try {
      const authResult = await getAuth(request);
      userId = authResult?.userId;
    } catch (authError) {
    }
    
    // If getAuth fails, use frontend userId as fallback
    if (!userId && frontendUserId) {
      userId = frontendUserId;
    }
    
    // Require authentication - no anonymous voting allowed
    if (!userId) {
      return NextResponse.json({
        success: false,
        error: 'Authentication required to vote'
      }, { status: 401 });
    }
    
    if (vote !== 'approve' && vote !== 'disapprove' && vote !== null) {
      return NextResponse.json({
        success: false,
        error: 'Invalid vote type. Must be "approve", "disapprove", or null'
      }, { status: 400 });
    }

    // Use the special approval-rating article UUID
    const articleId = '00000000-0000-0000-0000-000000000001';
    
    // Check if user already voted
    const { data: existingVote } = await supabase
      .from('votes')
      .select('id, vote_type')
      .eq('article_id', articleId)
      .eq('user_id', userId)
      .single();

    if (isToggleOff || vote === null) {
      // Remove existing vote (toggle off)
      if (existingVote) {
        await supabase
          .from('votes')
          .delete()
          .eq('id', existingVote.id);
      }
    } else {
      // Convert vote to integer
      const voteValue = vote === 'approve' ? 1 : -1;
      
      if (existingVote) {
        // Update existing vote
        await supabase
          .from('votes')
          .update({ vote_type: voteValue })
          .eq('id', existingVote.id);
      } else {
        // Create new vote
        await supabase
          .from('votes')
          .insert({
            article_id: articleId,
            user_id: userId,
            vote_type: voteValue
          });
      }
    }

    // Get updated totals from Supabase
    const { data: votesData, error: fetchError } = await supabase
      .from('votes')
      .select('vote_type, user_id')
      .eq('article_id', articleId);

    if (fetchError) {
      return NextResponse.json({
        success: false,
        error: 'Failed to fetch updated totals'
      }, { status: 500 });
    }

    // Filter out fake votes (votes with user_id starting with 'fake-')
    const realVotes = votesData?.filter(v => !v.user_id?.startsWith('fake-')) || [];
    
    // Calculate totals from real votes only (excluding fake votes)
    const approve = realVotes.filter(v => v.vote_type === 1).length || 0;
    const disapprove = realVotes.filter(v => v.vote_type === -1).length || 0;
    const totalVotes = approve + disapprove;
    const percentage = totalVotes > 0 ? Math.round((approve / totalVotes) * 100) : 0;

    const currentApproval = {
      approve,
      disapprove,
      percentage,
      totalVotes,
      lastUpdated: new Date()
    };

    if (!isToggleOff && vote !== null && isClerkUserId(userId)) {
      await xpAwardActivity(userId, 'CAST_VOTE');
    }

    return NextResponse.json({
      success: true,
      message: `Vote recorded: ${vote}`,
      data: currentApproval
    });
  } catch (error) {
    return NextResponse.json({ 
      success: false, 
      error: 'Failed to record vote' 
    }, { status: 500 });
  }
}

