import { NextResponse } from 'next/server';
import { supabase } from '@/lib/supabase';
import { clerkClient } from '@clerk/nextjs/server';

export async function GET() {
  try {
    if (!supabase) {
      return NextResponse.json({
        activeUsers: 0,
        totalDiscussions: 0,
        totalComments: 0,
        totalVotes: 0,
        totalDebates: 0,
        recentActivity: {
          newUsers: 0,
          newComments: 0,
          newVotes: 0,
        },
        topUsers: [],
        politicalDistribution: [],
      });
    }

    // Get real statistics from Supabase
    const [
      { count: articleComments },
      { count: articleVotes },
      { count: legacyDiscussions },
      { count: totalArticles },
      { count: userDiscussions },
      { count: discussionReplies }
    ] = await Promise.all([
      supabase.from('comments').select('*', { count: 'exact', head: true }),
      supabase.from('votes').select('*', { count: 'exact', head: true }),
      supabase.from('discussions').select('*', { count: 'exact', head: true }),
      supabase.from('articles').select('*', { count: 'exact', head: true }),
      supabase.from('user_discussions').select('*', { count: 'exact', head: true }),
      supabase.from('user_discussion_replies').select('*', { count: 'exact', head: true })
    ]);

    const totalDiscussions = (legacyDiscussions || 0) + (userDiscussions || 0);
    const totalComments = (articleComments || 0) + (discussionReplies || 0);
    const totalVotes = articleVotes || 0;

    // Get recent activity (last 24 hours)
    const yesterday = new Date();
    yesterday.setDate(yesterday.getDate() - 1);

    const [
      { count: recentArticleComments },
      { count: recentVotes },
      { count: recentDiscussionReplies }
    ] = await Promise.all([
      supabase.from('comments').select('*', { count: 'exact', head: true }).gte('created_at', yesterday.toISOString()),
      supabase.from('votes').select('*', { count: 'exact', head: true }).gte('created_at', yesterday.toISOString()),
      supabase.from('user_discussion_replies').select('*', { count: 'exact', head: true }).gte('created_at', yesterday.toISOString())
    ]);

    const recentComments = (recentArticleComments || 0) + (recentDiscussionReplies || 0);

    // Estimate active users (unique users who voted or commented in last 2 hours)
    const twoHoursAgo = new Date();
    twoHoursAgo.setHours(twoHoursAgo.getHours() - 2);

    const [
      { data: recentVoters },
      { data: recentCommenters },
      { data: recentReplyAuthors },
      { data: recentViewers }
    ] = await Promise.all([
      supabase
        .from('votes')
        .select('user_id')
        .gte('created_at', twoHoursAgo.toISOString()),
      supabase
        .from('comments')
        .select('author, user_id')
        .gte('created_at', twoHoursAgo.toISOString()),
      supabase
        .from('user_discussion_replies')
        .select('author, user_id')
        .gte('created_at', twoHoursAgo.toISOString()),
      // Try to get recent viewers from article interactions if the table exists
      supabase
        .from('article_interactions')
        .select('user_id')
        .eq('interaction_type', 'view')
        .gte('created_at', twoHoursAgo.toISOString())
        .limit(200) // Limit to avoid performance issues
    ]);

    const allUsers = [
      ...(recentVoters?.map(u => u.user_id) || []),
      ...(recentCommenters?.map(u => u.user_id || u.author) || []),
      ...(recentReplyAuthors?.map(u => u.user_id || u.author) || []),
      ...(recentViewers?.map(u => u.user_id) || [])
    ];
    const activeUsers = new Set(allUsers).size;

    // Get top commenter (user with most comments) - exclude Anonymous
    // Check both comments and discussion replies
    const [commentsData, repliesData] = await Promise.all([
      supabase
      .from('comments')
        .select('author, user_id')
        .not('author', 'is', null)
        .not('author', 'eq', '')
        .not('author', 'eq', 'Anonymous'),
      supabase
        .from('user_discussion_replies')
        .select('author, user_id')
      .not('author', 'is', null)
      .not('author', 'eq', '')
        .not('author', 'eq', 'Anonymous')
    ]);

    const topCommenterData = [...(commentsData.data || []), ...(repliesData.data || [])];


    let topCommenter = null;
    if (topCommenterData && topCommenterData.length > 0) {
      // Count comments per user_id (more reliable than author names)
      const commentCounts = topCommenterData.reduce((acc: Record<string, number>, comment: any) => {
        if (comment.user_id) {
          acc[comment.user_id] = (acc[comment.user_id] || 0) + 1;
        }
        return acc;
      }, {});


      // Find the user with most comments
      const sortedUsers = Object.entries(commentCounts)
        .sort(([,a], [,b]) => b - a);
      
      
      if (sortedUsers.length > 0) {
        const topUserId = sortedUsers[0][0];
        const commentCount = sortedUsers[0][1];
        
        // Fetch current username from Clerk
        try {
          const clerkUser = await clerkClient.users.getUser(topUserId);
          const currentUsername = clerkUser.username || 
                                clerkUser.firstName || 
                                clerkUser.emailAddresses?.[0]?.emailAddress?.split('@')[0] || 
                                'Anonymous';
          
          topCommenter = {
            username: currentUsername,
            commentCount: commentCount
          };
        } catch (error) {
          // Fallback to stored author name
          const fallbackComment = topCommenterData.find(c => c.user_id === topUserId);
        topCommenter = {
            username: fallbackComment?.author || 'Anonymous',
            commentCount: commentCount
        };
        }
      }
    } else {
    }

    return NextResponse.json({
      activeUsers,
      totalDiscussions: totalDiscussions || 0,
      totalComments: totalComments || 0,
      totalVotes: totalVotes || 0,
      totalDebates: 0, // No debates table yet
      recentActivity: {
        newUsers: 0, // Would need user registration tracking
        newComments: recentComments || 0,
        newVotes: recentVotes || 0,
      },
      topUsers: [], // Would need user activity tracking
      politicalDistribution: [], // Would need user political affiliation tracking
      topCommenter: topCommenter,
    });
  } catch (error) {
    return NextResponse.json(
      { error: 'Failed to fetch platform statistics' },
      { status: 500 }
    );
  }
}