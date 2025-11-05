import { NextResponse } from 'next/server';
import { supabase } from '@/lib/supabase';
import { clerkClient } from '@clerk/nextjs/server';

export async function GET() {
  try {
    if (!supabase) {
      return NextResponse.json({
        success: true,
        data: {
          activeUsers: 0,
          totalDiscussions: 0,
          totalComments: 0,
          totalVotes: 0,
          totalDebates: 0,
          recentActivity: {
            newUsers: 0,
            newComments: 0,
            newVotes: 0
          },
          topUsers: [],
          politicalDistribution: [],
          lastUpdated: new Date()
        }
      });
    }

    // Get real-time metrics from Supabase
    const [
      { count: totalComments },
      { count: totalVotes },
      { count: totalDiscussions },
      { count: totalArticles }
    ] = await Promise.all([
      supabase.from('comments').select('*', { count: 'exact', head: true }),
      supabase.from('votes').select('*', { count: 'exact', head: true }),
      supabase.from('discussions').select('*', { count: 'exact', head: true }),
      supabase.from('articles').select('*', { count: 'exact', head: true })
    ]);

    // Get recent activity (last 15 minutes for more realistic real-time feel)
    const fifteenMinutesAgo = new Date();
    fifteenMinutesAgo.setMinutes(fifteenMinutesAgo.getMinutes() - 15);

    const [
      { count: recentComments },
      { count: recentVotes }
    ] = await Promise.all([
      supabase.from('comments').select('*', { count: 'exact', head: true }).gte('created_at', fifteenMinutesAgo.toISOString()),
      supabase.from('votes').select('*', { count: 'exact', head: true }).gte('created_at', fifteenMinutesAgo.toISOString())
    ]);

    // Estimate active users (unique users who voted or commented in last 15 minutes)
    // Also include users who viewed articles recently for more accurate count
    const [
      { data: recentVoters },
      { data: recentCommenters },
      { data: recentViewers }
    ] = await Promise.all([
      supabase
        .from('votes')
        .select('user_id')
        .gte('created_at', fifteenMinutesAgo.toISOString()),
      supabase
        .from('comments')
        .select('author')
        .gte('created_at', fifteenMinutesAgo.toISOString()),
      // Try to get recent viewers from article interactions if the table exists
      supabase
        .from('article_interactions')
        .select('user_id')
        .eq('interaction_type', 'view')
        .gte('created_at', fifteenMinutesAgo.toISOString())
        .limit(100) // Limit to avoid performance issues
    ]);

    const allUsers = [
      ...(recentVoters?.map(u => u.user_id) || []),
      ...(recentCommenters?.map(u => u.author) || []),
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
    }

    const metrics = {
      activeUsers,
      totalDiscussions: totalDiscussions || 0,
      totalComments: totalComments || 0,
      totalVotes: totalVotes || 0,
      totalDebates: 0, // No debates table yet
      recentActivity: {
        newUsers: 0, // Would need user registration tracking
        newComments: recentComments || 0,
        newVotes: recentVotes || 0
      },
      topUsers: [], // Would need user activity tracking
      politicalDistribution: [], // Would need user political affiliation tracking
      topCommenter: topCommenter,
      lastUpdated: new Date()
    };

    return NextResponse.json({
      success: true,
      data: metrics
    });
  } catch (error) {
    return NextResponse.json({ 
      success: false, 
      error: 'Failed to fetch live metrics' 
    }, { status: 500 });
  }
}

