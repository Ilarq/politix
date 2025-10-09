// Vote storage that uses Supabase directly with proper integer-based voting
// This ensures each user's votes are completely isolated and properly aggregated

import { supabase } from './supabase';

// Generate a deterministic UUID from a string
function generateDeterministicUUID(input: string): string {
  // Use crypto.createHash for better UUID generation
  const crypto = require('crypto');
  const hash = crypto.createHash('md5').update(input).digest('hex');
  
  // Format as proper UUID: xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx
  return `${hash.substring(0, 8)}-${hash.substring(8, 12)}-4${hash.substring(12, 15)}-8${hash.substring(15, 18)}-${hash.substring(18, 30)}`;
}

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
        // Convert article ID to UUID for Supabase compatibility
        const articleUuid = generateDeterministicUUID(articleId);
        const { data: votesData, error } = await supabase
          .from('votes')
          .select('vote_type, user_id')
          .eq('article_id', articleUuid);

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
    console.log('voteStorage.vote called with:', { articleId, userId, voteType, voteValue });
    
    // Save directly to Supabase - no local caching
    if (supabase) {
      try {
        
        // First, ensure the article exists in the articles table
        const articleUuid = generateDeterministicUUID(articleId);
        console.log('Generated UUID for article:', articleId, '->', articleUuid);
        
        const { error: articleError } = await supabase
          .from('articles')
          .upsert({
            id: articleUuid,
            title: `Article ${articleId}`,
            content: `Content for article ${articleId}`,
            source: 'Politix Platform',
            published_at: new Date().toISOString(),
            created_at: new Date().toISOString()
          });

        if (articleError) {
          console.log('Error upserting article:', articleError);
        } else {
          console.log('Successfully upserted article:', articleId);
        }
        
        // Check if user already voted
        console.log('Checking for existing vote...');
        const { data: existingVote, error: existingVoteError } = await supabase
          .from('votes')
          .select('id, vote_type')
          .eq('article_id', articleUuid)
          .eq('user_id', userId)
          .single();
        
        console.log('Existing vote query result:', { existingVote, existingVoteError });

        if (existingVote) {
          console.log('Found existing vote:', existingVote);
          // If same vote → remove (toggle off)
          if (existingVote.vote_type === voteValue) {
            console.log('Removing existing vote (toggle off)');
            const { error: deleteError } = await supabase
              .from('votes')
              .delete()
              .eq('id', existingVote.id);
            if (deleteError) {
              console.log('Error deleting vote:', deleteError);
            } else {
              console.log('Successfully deleted vote');
            }
          } else {
            console.log('Updating existing vote');
            const { error: updateError } = await supabase
              .from('votes')
              .update({ vote_type: voteValue })
              .eq('id', existingVote.id);
            if (updateError) {
              console.log('Error updating vote:', updateError);
            } else {
              console.log('Successfully updated vote');
            }
          }
        } else {
          console.log('No existing vote found, creating new vote');
          // Create new vote
          const { error: insertError } = await supabase
            .from('votes')
            .insert({
              article_id: articleUuid,
              user_id: userId,
              vote_type: voteValue
            });
          if (insertError) {
            console.log('Error inserting vote:', insertError);
          } else {
            console.log('Successfully inserted vote');
          }
        }
      } catch (error) {
        // Silent error handling
      }
    }
    
    // Return fresh data from Supabase
    console.log('Fetching fresh vote data...');
    const freshData = await voteStorage.get(articleId, userId);
    console.log('Fresh vote data:', freshData);
    return freshData;
  }
};
