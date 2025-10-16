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

export interface ArticleDetails {
  article_id: string;
  title: string;
  description?: string;
  url?: string;
  source_name?: string;
  published_at?: string;
  image_url?: string;
  category?: string;
}

export const voteStorage = {
  // Store article details when votes are cast
  storeArticleDetails: async (articleDetails: ArticleDetails): Promise<void> => {
    if (!supabase) return;
    
    try {
      console.log('Storing article details:', articleDetails);
      
      // Use upsert to insert or update article details
      const { error } = await supabase
        .from('article_details')
        .upsert({
          article_id: articleDetails.article_id,
          title: articleDetails.title,
          description: articleDetails.description,
          url: articleDetails.url,
          source_name: articleDetails.source_name,
          published_at: articleDetails.published_at,
          image_url: articleDetails.image_url,
          category: articleDetails.category || 'politics',
          updated_at: new Date().toISOString()
        }, {
          onConflict: 'article_id'
        });
      
      if (error) {
        console.error('Error storing article details:', error);
      } else {
        console.log('Successfully stored article details');
      }
    } catch (error) {
      console.error('Exception storing article details:', error);
    }
  },

  get: async (articleId: string, userId?: string): Promise<VoteData> => {
    // Always fetch fresh data from Supabase - no caching
    if (supabase) {
      try {
        // Use article_votes table directly
        const { data: votesData, error } = await supabase
          .from('article_votes')
          .select('vote_value, user_id')
          .eq('article_id', articleId);

        if (!error && votesData) {
          // Calculate totals from individual votes using integers
          const upvotes = votesData.filter(v => v.vote_value === 1).length;
          const downvotes = votesData.filter(v => v.vote_value === -1).length;
          const netScore = votesData.reduce((sum, v) => sum + (v.vote_value || 0), 0);
          const totalVotes = votesData.length;
          
          // Get user's specific vote if userId provided
          let userVote: number | null = null;
          if (userId) {
            const userVoteData = votesData.find(v => v.user_id === userId);
            userVote = userVoteData ? userVoteData.vote_value : null;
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

  vote: async (articleId: string, userId: string, voteType: 'upvote' | 'downvote', articleDetails?: ArticleDetails): Promise<VoteData> => {
    // Convert vote type to integer
    const voteValue = voteType === 'upvote' ? 1 : -1;
    console.log('voteStorage.vote called with:', { articleId, userId, voteType, voteValue });
    
    // Store article details if provided
    if (articleDetails) {
      await voteStorage.storeArticleDetails(articleDetails);
    }
    
    // Save directly to Supabase - no local caching
    if (supabase) {
      try {
        
        // Check if user already voted
        console.log('Checking for existing vote...');
        const { data: existingVote, error: existingVoteError } = await supabase
          .from('article_votes')
          .select('id, vote_value')
          .eq('article_id', articleId)
          .eq('user_id', userId)
          .single();
        
        console.log('Existing vote query result:', { existingVote, existingVoteError });

        if (existingVote) {
          console.log('Found existing vote:', existingVote);
          // If same vote → remove (toggle off)
          if (existingVote.vote_value === voteValue) {
            console.log('Removing existing vote (toggle off)');
            const { error: deleteError } = await supabase
              .from('article_votes')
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
              .from('article_votes')
              .update({ vote_value: voteValue })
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
            .from('article_votes')
            .insert({
              article_id: articleId,
              user_id: userId,
              vote_value: voteValue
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
