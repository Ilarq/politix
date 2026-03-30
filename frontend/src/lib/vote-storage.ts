// Vote storage that uses Supabase directly with proper integer-based voting
// This ensures each user's votes are completely isolated and properly aggregated
//
// IMPORTANT: Use service role on the server — RLS expects Supabase Auth uid, not Clerk ids.
// This module is only imported from API routes (never client components).

import { createClient, SupabaseClient } from '@supabase/supabase-js';

function getSupabaseForVotes(): SupabaseClient | null {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anon = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  const service = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !anon) return null;
  return createClient(url, service || anon);
}

const supabase = getSupabaseForVotes();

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
      } else {
      }
    } catch (error) {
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
      }
    }

    // Return default if no data found
    return { upvotes: 0, downvotes: 0, userVote: null, netScore: 0, totalVotes: 0 };
  },

  vote: async (articleId: string, userId: string, voteType: 'upvote' | 'downvote', articleDetails?: ArticleDetails): Promise<VoteData> => {
    // Convert vote type to integer
    const voteValue = voteType === 'upvote' ? 1 : -1;
    
    // Store article details if provided
    if (articleDetails) {
      await voteStorage.storeArticleDetails(articleDetails);
    }
    
    // Save directly to Supabase - no local caching
    if (supabase) {
      try {
        
        // Check if user already voted
        const { data: existingVote, error: existingVoteError } = await supabase
          .from('article_votes')
          .select('id, vote_value')
          .eq('article_id', articleId)
          .eq('user_id', userId)
          .single();
        

        if (existingVote) {
          // If same vote → remove (toggle off)
          if (existingVote.vote_value === voteValue) {
            const { error: deleteError } = await supabase
              .from('article_votes')
              .delete()
              .eq('id', existingVote.id);
            if (deleteError && process.env.NODE_ENV === 'development') {
              console.error('[vote-storage] article_votes delete failed:', deleteError);
            }
          } else {
            const { error: updateError } = await supabase
              .from('article_votes')
              .update({ vote_value: voteValue })
              .eq('id', existingVote.id);
            if (updateError && process.env.NODE_ENV === 'development') {
              console.error('[vote-storage] article_votes update failed:', updateError);
            }
          }
        } else {
          // Create new vote
          const { error: insertError } = await supabase
            .from('article_votes')
            .insert({
              article_id: articleId,
              user_id: userId,
              vote_value: voteValue
            });
          if (insertError && process.env.NODE_ENV === 'development') {
            console.error('[vote-storage] article_votes insert failed:', insertError);
          }
        }
      } catch (error) {
        if (process.env.NODE_ENV === 'development') {
          console.error('[vote-storage] vote error:', error);
        }
      }
    } else if (process.env.NODE_ENV === 'development') {
      console.warn('[vote-storage] Supabase not configured — votes are not persisted');
    }
    
    // Return fresh data from Supabase
    const freshData = await voteStorage.get(articleId, userId);
    if (process.env.NODE_ENV === 'development') {
      console.log('[vote-storage] article vote result', {
        articleId,
        userId,
        requested: voteType,
        userVoteAfter: freshData.userVote,
        upvotes: freshData.upvotes,
        downvotes: freshData.downvotes,
      });
    }
    return freshData;
  }
};
