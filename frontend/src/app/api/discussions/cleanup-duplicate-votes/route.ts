import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
);

export async function POST(request: NextRequest) {
  try {
    // Clean up duplicate votes in discussion_votes table
    // Keep only the most recent vote per user per discussion
    
    // First, find all discussions with votes
    const { data: allVotes, error: fetchError } = await supabase
      .from('discussion_votes')
      .select('id, user_id, discussion_id, vote_value, created_at')
      .order('created_at', { ascending: false });

    if (fetchError) {
      return NextResponse.json({ error: 'Failed to fetch votes' }, { status: 500 });
    }

    if (!allVotes || allVotes.length === 0) {
      return NextResponse.json({ 
        success: true, 
        message: 'No votes to clean up',
        removed: 0
      });
    }

    // Group votes by user_id and discussion_id
    const voteMap = new Map<string, { id: string; created_at: string }[]>();
    
    for (const vote of allVotes) {
      const key = `${vote.user_id}|${vote.discussion_id}`;
      if (!voteMap.has(key)) {
        voteMap.set(key, []);
      }
      voteMap.get(key)!.push({
        id: vote.id,
        created_at: vote.created_at || new Date().toISOString()
      });
    }

    // Find duplicates (entries with more than one vote per user/discussion)
    const duplicatesToRemove: string[] = [];
    
    for (const [key, votes] of Array.from(voteMap.entries())) {
      if (votes.length > 1) {
        // Sort by created_at descending (most recent first)
        votes.sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());
        
        // Keep the first (most recent), remove the rest
        for (let i = 1; i < votes.length; i++) {
          duplicatesToRemove.push(votes[i].id);
        }
      }
    }

    // Delete duplicate votes
    let removedCount = 0;
    if (duplicatesToRemove.length > 0) {
      const { error: deleteError } = await supabase
        .from('discussion_votes')
        .delete()
        .in('id', duplicatesToRemove);

      if (deleteError) {
        return NextResponse.json({ 
          error: 'Failed to delete duplicate votes', 
          details: deleteError.message 
        }, { status: 500 });
      }

      removedCount = duplicatesToRemove.length;
    }

    // Recalculate vote counts for all discussions
    const { data: allDiscussions, error: discussionsError } = await supabase
      .from('user_discussions')
      .select('id');

    if (!discussionsError && allDiscussions) {
      for (const discussion of allDiscussions) {
        // Get unique votes for this discussion
        const { data: votes, error: votesError } = await supabase
          .from('discussion_votes')
          .select('vote_value, user_id')
          .eq('discussion_id', discussion.id);

        if (!votesError && votes) {
          // Count unique users
          const userVoteMap = new Map<string, number>();
          for (const vote of votes) {
            if (!userVoteMap.has(vote.user_id)) {
              userVoteMap.set(vote.user_id, vote.vote_value);
            }
          }

          const upvotes = Array.from(userVoteMap.values()).filter(v => v === 1).length;
          const downvotes = Array.from(userVoteMap.values()).filter(v => v === -1).length;

          // Update discussion with correct counts
          await supabase
            .from('user_discussions')
            .update({ upvotes, downvotes })
            .eq('id', discussion.id);
        }
      }
    }

    return NextResponse.json({
      success: true,
      message: `Cleaned up ${removedCount} duplicate votes`,
      removed: removedCount,
      totalVotes: allVotes.length,
      uniqueVotes: allVotes.length - removedCount
    });

  } catch (error) {
    return NextResponse.json({ 
      error: 'Internal server error',
      details: error instanceof Error ? error.message : 'Unknown error'
    }, { status: 500 });
  }
}

