import { NextResponse } from 'next/server';
import { supabase } from '@/lib/supabase';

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

    // Get recent activity (last 5 minutes for real-time feel)
    const fiveMinutesAgo = new Date();
    fiveMinutesAgo.setMinutes(fiveMinutesAgo.getMinutes() - 5);

    const [
      { count: recentComments },
      { count: recentVotes }
    ] = await Promise.all([
      supabase.from('comments').select('*', { count: 'exact', head: true }).gte('created_at', fiveMinutesAgo.toISOString()),
      supabase.from('votes').select('*', { count: 'exact', head: true }).gte('created_at', fiveMinutesAgo.toISOString())
    ]);

    // Estimate active users (unique users who voted or commented in last 5 minutes)
    const [
      { data: recentVoters },
      { data: recentCommenters }
    ] = await Promise.all([
      supabase
        .from('votes')
        .select('user_id')
        .gte('created_at', fiveMinutesAgo.toISOString()),
      supabase
        .from('comments')
        .select('author')
        .gte('created_at', fiveMinutesAgo.toISOString())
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

    console.log('Top commenter data from database:', topCommenterData);
    console.log('Number of comments found:', topCommenterData?.length || 0);

    let topCommenter = null;
    if (topCommenterData && topCommenterData.length > 0) {
      // Count comments per author
      const commentCounts = topCommenterData.reduce((acc: Record<string, number>, comment: any) => {
        if (comment.author) {
          acc[comment.author] = (acc[comment.author] || 0) + 1;
        }
        return acc;
      }, {});

      console.log('Comment counts by author:', commentCounts);

      // Find the author with most comments
      const sortedAuthors = Object.entries(commentCounts)
        .sort(([,a], [,b]) => b - a);
      
      console.log('Sorted authors:', sortedAuthors);
      
      if (sortedAuthors.length > 0) {
        topCommenter = {
          username: sortedAuthors[0][0],
          commentCount: sortedAuthors[0][1]
        };
        console.log('Top commenter selected:', topCommenter);
      }
    } else {
      console.log('No comment data found for top commenter');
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
    console.error('Error fetching live metrics:', error);
    return NextResponse.json({ 
      success: false, 
      error: 'Failed to fetch live metrics' 
    }, { status: 500 });
  }
}

