// Vote storage that uses Supabase directly with proper integer-based voting
// This ensures each user's votes are completely isolated and properly aggregated

import { supabase } from './supabase';

export interface VoteData {
  upvotes: number;
  downvotes: number;
  userVote: number | null; // 1 for upvote, -1 for downvote, null for no vote
  netScore: number;
  totalVotes: number;
}

export const voteStorage = {
  get: async (articleId: string, userId?: string): Promise<VoteData> => {
    // Always fetch fresh data from Supabase - no caching
    if (supabase) {
      try {
        // Use the article ID directly (no more hashing)
        const { data: votesData, error } = await supabase
          .from('votes')
          .select('vote_type, user_id')
          .eq('article_id', articleId);

        if (!error && votesData) {
          // Calculate totals from individual votes using integers
          const upvotes = votesData.filter(v => v.vote_type === 1).length;
          const downvotes = votesData.filter(v => v.vote_type === -1).length;
          const netScore = votesData.reduce((sum, v) => sum + (v.vote_type || 0), 0);
          const totalVotes = votesData.length;
          
          // Get user's specific vote if userId provided
          let userVote: number | null = null;
          if (userId) {
            const userVoteData = votesData.find(v => v.user_id === userId);
            userVote = userVoteData ? userVoteData.vote_type : null;
          }

          return { upvotes, downvotes, userVote, netScore, totalVotes };
        }
      } catch (error) {
        console.error('Error loading votes from Supabase:', error);
      }
    }

    // Return default if no data found
    return { upvotes: 0, downvotes: 0, userVote: null, netScore: 0, totalVotes: 0 };
  },

  vote: async (articleId: string, userId: string, voteType: 'upvote' | 'downvote'): Promise<VoteData> => {
    // Convert vote type to integer
    const voteValue = voteType === 'upvote' ? 1 : -1;
    
    // Save directly to Supabase - no local caching
    if (supabase) {
      try {
        console.log('Saving vote to Supabase:', { article_id: articleId, user_id: userId, vote_type: voteValue });
        
        // First, ensure the article exists in the articles table
        const { error: articleError } = await supabase
          .from('articles')
          .upsert({
            id: articleId,
            title: `Article ${articleId}`,
            content: `Content for article ${articleId}`,
            source: 'Politix Platform',
            published_at: new Date().toISOString(),
            created_at: new Date().toISOString()
          });

        if (articleError) {
          console.error('Error creating/updating article:', articleError);
        }
        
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

        console.log('Successfully saved vote to Supabase');
      } catch (error) {
        console.error('Error saving vote to Supabase:', error);
      }
    } else {
      console.log('Supabase client not available for vote storage');
    }
    
    // Return fresh data from Supabase
    return await voteStorage.get(articleId, userId);
  }
};
