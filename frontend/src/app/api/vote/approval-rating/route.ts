import { NextResponse } from 'next/server';
import { supabase } from '@/lib/supabase';
import { auth } from '@clerk/nextjs/server';
import { getUserIdFromRequest } from '@/lib/user-id-helper';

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
      .select('vote_type')
      .eq('article_id', articleId);

    if (error) {
      console.error('Error fetching votes:', error);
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

    // Calculate totals from individual votes using integers
    const approve = votesData?.filter(v => v.vote_type === 1).length || 0;
    const disapprove = votesData?.filter(v => v.vote_type === -1).length || 0;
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
    console.error('Error fetching approval rating:', error);
    return NextResponse.json({ 
      success: false, 
      error: 'Failed to fetch approval rating' 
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
    
    // Get user ID from Clerk authentication - require authentication
    let userId = null;
    try {
      const authResult = await auth();
      userId = authResult?.userId;
    } catch (authError) {
      console.error('Authentication error:', authError);
    }
    
    // Require authentication - no anonymous voting allowed
    if (!userId) {
      return NextResponse.json({
        success: false,
        error: 'Authentication required to vote'
      }, { status: 401 });
    }
    
    if (vote !== 'approve' && vote !== 'disapprove') {
      return NextResponse.json({
        success: false,
        error: 'Invalid vote type. Must be "approve" or "disapprove"'
      }, { status: 400 });
    }

    // Use the special approval-rating article UUID
    const articleId = '00000000-0000-0000-0000-000000000001';
    
    // Convert vote to integer
    const voteValue = vote === 'approve' ? 1 : -1;
    
    // Check if user already voted
    const { data: existingVote } = await supabase
      .from('votes')
      .select('id, vote_type')
      .eq('article_id', articleId)
      .eq('user_id', userId)
      .single();

    if (existingVote) {
      // If same vote → remove (toggle off)
      if (existingVote.vote_type === voteValue) {
        await supabase
          .from('votes')
          .delete()
          .eq('id', existingVote.id);
      } else {
        // Update vote
        await supabase
          .from('votes')
          .update({ vote_type: voteValue })
          .eq('id', existingVote.id);
      }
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

    // Get updated totals from Supabase
    const { data: votesData, error: fetchError } = await supabase
      .from('votes')
      .select('vote_type')
      .eq('article_id', articleId);

    if (fetchError) {
      console.error('Error fetching votes:', fetchError);
      return NextResponse.json({
        success: false,
        error: 'Failed to fetch updated totals'
      }, { status: 500 });
    }

    // Calculate totals using integers
    const approve = votesData?.filter(v => v.vote_type === 1).length || 0;
    const disapprove = votesData?.filter(v => v.vote_type === -1).length || 0;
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
      message: `Vote recorded: ${vote}`,
      data: currentApproval
    });
  } catch (error) {
    console.error('Error recording approval vote:', error);
    return NextResponse.json({ 
      success: false, 
      error: 'Failed to record vote' 
    }, { status: 500 });
  }
}

