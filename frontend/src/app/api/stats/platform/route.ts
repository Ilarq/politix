import { NextResponse } from 'next/server';
import { supabase } from '@/lib/supabase';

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

    // Get recent activity (last 24 hours)
    const yesterday = new Date();
    yesterday.setDate(yesterday.getDate() - 1);

    const [
      { count: recentComments },
      { count: recentVotes }
    ] = await Promise.all([
      supabase.from('comments').select('*', { count: 'exact', head: true }).gte('created_at', yesterday.toISOString()),
      supabase.from('votes').select('*', { count: 'exact', head: true }).gte('created_at', yesterday.toISOString())
    ]);

    // Estimate active users (unique users who voted or commented in last hour)
    const oneHourAgo = new Date();
    oneHourAgo.setHours(oneHourAgo.getHours() - 1);

    const [
      { data: recentVoters },
      { data: recentCommenters }
    ] = await Promise.all([
      supabase
        .from('votes')
        .select('user_id')
        .gte('created_at', oneHourAgo.toISOString()),
      supabase
        .from('comments')
        .select('author')
        .gte('created_at', oneHourAgo.toISOString())
    ]);

    const allUsers = [
      ...(recentVoters?.map(u => u.user_id) || []),
      ...(recentCommenters?.map(u => u.author) || [])
    ];
    const activeUsers = new Set(allUsers).size;

    // Get top commenter (user with most comments) - exclude Anonymous
    const { data: topCommenterData } = await supabase
      .from('comments')
      .select('author')
      .not('author', 'is', null)
      .not('author', 'eq', '')
      .not('author', 'eq', 'Anonymous');

    console.log('Platform stats - Top commenter data from database:', topCommenterData);
    console.log('Platform stats - Number of comments found:', topCommenterData?.length || 0);

    let topCommenter = null;
    if (topCommenterData && topCommenterData.length > 0) {
      // Count comments per author
      const commentCounts = topCommenterData.reduce((acc: Record<string, number>, comment: any) => {
        if (comment.author) {
          acc[comment.author] = (acc[comment.author] || 0) + 1;
        }
        return acc;
      }, {});

      console.log('Platform stats - Comment counts by author:', commentCounts);

      // Find the author with most comments
      const sortedAuthors = Object.entries(commentCounts)
        .sort(([,a], [,b]) => b - a);
      
      console.log('Platform stats - Sorted authors:', sortedAuthors);
      
      if (sortedAuthors.length > 0) {
        topCommenter = {
          username: sortedAuthors[0][0],
          commentCount: sortedAuthors[0][1]
        };
        console.log('Platform stats - Top commenter selected:', topCommenter);
      }
    } else {
      console.log('Platform stats - No comment data found for top commenter');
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
    console.error('Error in platform stats API:', error);
    return NextResponse.json(
      { error: 'Failed to fetch platform statistics' },
      { status: 500 }
    );
  }
}