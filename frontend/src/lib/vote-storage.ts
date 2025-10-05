// Shared vote storage for all vote-related APIs
// This ensures consistency across different API endpoints

import { supabase } from './supabase';

export interface VoteData {
  upvotes: number;
  downvotes: number;
  userVotes: Record<string, string>;
}

// Global vote storage - this will be shared across all API routes
// Using a global variable to ensure persistence in serverless environment
declare global {
  var __voteStorage: Record<string, VoteData> | undefined;
}

// Initialize global storage if it doesn't exist
if (!global.__voteStorage) {
  global.__voteStorage = {};
}

const votes = global.__voteStorage;

export const voteStorage = {
  get: async (articleId: string): Promise<VoteData> => {
    // First check local cache
    if (votes[articleId]) {
      return votes[articleId];
    }

    // If not in cache, try to load from Supabase
    if (supabase) {
      try {
        // Create a UUID-compatible hash for the article ID
        const crypto = require('crypto');
        const hash = crypto.createHash('md5').update(articleId).digest('hex');
        const uuidArticleId = `${hash.substring(0, 8)}-${hash.substring(8, 12)}-${hash.substring(12, 16)}-${hash.substring(16, 20)}-${hash.substring(20, 32)}`;
        
        const { data: votesData, error } = await supabase
          .from('votes')
          .select('*')
          .eq('article_id', uuidArticleId);

        if (!error && votesData) {
          // Calculate totals from individual votes
          const upvotes = votesData.filter(v => v.vote_type === 'upvote').length;
          const downvotes = votesData.filter(v => v.vote_type === 'downvote').length;
          const userVotes: Record<string, string> = {};
          
          votesData.forEach(vote => {
            userVotes[vote.user_id] = vote.vote_type;
          });

          const voteData = { upvotes, downvotes, userVotes };
          votes[articleId] = voteData;
          return voteData;
        }
      } catch (error) {
        console.error('Error loading votes from Supabase:', error);
      }
    }

    // Return default if no data found
    return { upvotes: 0, downvotes: 0, userVotes: {} };
  },

  set: (articleId: string, data: VoteData): void => {
    votes[articleId] = data;
  },

  update: (articleId: string, updates: Partial<VoteData>): VoteData => {
    const current = votes[articleId] || { upvotes: 0, downvotes: 0, userVotes: {} };
    const updated = { ...current, ...updates };
    voteStorage.set(articleId, updated);
    return updated;
  },

  vote: async (articleId: string, userId: string, voteType: 'upvote' | 'downvote'): Promise<VoteData> => {
    const current = await voteStorage.get(articleId);
    
    // Check if user already voted
    const existingVote = current.userVotes[userId];
    
    if (existingVote) {
      // Remove existing vote
      if (existingVote === 'upvote') {
        current.upvotes--;
      } else if (existingVote === 'downvote') {
        current.downvotes--;
      }
    }

    // Add new vote
    if (voteType === 'upvote') {
      current.upvotes++;
    } else if (voteType === 'downvote') {
      current.downvotes++;
    }

    // Update user's vote
    current.userVotes[userId] = voteType;
    
    // Save to Supabase
    if (supabase) {
      try {
        // Create a UUID-compatible hash for the article ID
        const crypto = require('crypto');
        const hash = crypto.createHash('md5').update(articleId).digest('hex');
        const uuidArticleId = `${hash.substring(0, 8)}-${hash.substring(8, 12)}-${hash.substring(12, 16)}-${hash.substring(16, 20)}-${hash.substring(20, 32)}`;
        
        console.log('Saving vote to Supabase:', { article_id: uuidArticleId, user_id: userId, vote_type: voteType });
        
        // First, ensure the article exists in the articles table
        const { error: articleError } = await supabase
          .from('articles')
          .upsert({
            id: uuidArticleId,
            title: `Article ${articleId}`,
            content: `Content for article ${articleId}`,
            source: 'Politix Platform',
            published_at: new Date().toISOString(),
            created_at: new Date().toISOString()
          });

        if (articleError) {
          console.error('Error creating/updating article:', articleError);
        }
        
        // Then, delete existing vote for this user and article
        const { error: deleteError } = await supabase
          .from('votes')
          .delete()
          .eq('article_id', uuidArticleId)
          .eq('user_id', userId);

        if (deleteError) {
          console.error('Error deleting existing vote:', deleteError);
        }

        // Finally, insert the new vote
        const { error: insertError } = await supabase
          .from('votes')
          .insert({
            id: crypto.randomUUID(),
            article_id: uuidArticleId,
            user_id: userId,
            vote_type: voteType,
            created_at: new Date().toISOString()
          });

        if (insertError) {
          console.error('Error inserting vote:', insertError);
        } else {
          console.log('Successfully saved vote to Supabase');
        }
      } catch (error) {
        console.error('Error saving vote to Supabase:', error);
      }
    } else {
      console.log('Supabase client not available for vote storage');
    }
    
    voteStorage.set(articleId, current);
    return current;
  }
};
