import { Request, Response } from 'express';
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

export const getPlatformStats = async (_req: Request, res: Response) => {
  try {
    // Get active users count (users who have created content or voted)
    const activeUsers = await prisma.user.count({
      where: {
        OR: [
          { comments: { some: {} } },
          { votes: { some: {} } },
          { discussions: { some: {} } },
          { debateSubmissions: { some: {} } }
        ]
      }
    });

    // Get total discussions count
    const totalDiscussions = await prisma.post.count({
      where: { type: 'DISCUSSION' }
    });

    // Get total comments count (including nested replies)
    const totalComments = await prisma.comment.count();

    // Get total votes cast
    const totalVotes = await prisma.vote.count();

    // Get recent activity (last 30 days)
    const thirtyDaysAgo = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
    
    const recentUsers = await prisma.user.count({
      where: {
        createdAt: { gte: thirtyDaysAgo }
      }
    });

    const recentComments = await prisma.comment.count({
      where: {
        createdAt: { gte: thirtyDaysAgo }
      }
    });

    const recentVotes = await prisma.vote.count({
      where: {
        createdAt: { gte: thirtyDaysAgo }
      }
    });

    // Get debates count
    const totalDebates = await prisma.debate.count();

    // Get most active users (top 5)
    const topUsers = await prisma.user.findMany({
      select: {
        username: true,
        _count: {
          select: {
            comments: true,
            votes: true,
            discussions: true
          }
        }
      },
      orderBy: {
        comments: {
          _count: 'desc'
        }
      },
      take: 5
    });

    // Get political affiliation distribution
    const politicalDistribution = await prisma.user.groupBy({
      by: ['politicalAffiliation'],
      _count: {
        politicalAffiliation: true
      },
      where: {
        politicalAffiliation: { not: null }
      }
    });

    const stats = {
      activeUsers,
      totalDiscussions,
      totalComments,
      totalVotes,
      totalDebates,
      recentActivity: {
        newUsers: recentUsers,
        newComments: recentComments,
        newVotes: recentVotes
      },
      topUsers: topUsers.map(user => ({
        username: user.username,
        totalActivity: user._count.comments + user._count.votes + user._count.discussions
      })),
      politicalDistribution: politicalDistribution.map(item => ({
        affiliation: item.politicalAffiliation,
        count: item._count.politicalAffiliation
      }))
    };

    res.json(stats);
  } catch (error) {
    console.error('Error fetching platform stats:', error);
    res.status(500).json({ error: 'Failed to fetch platform statistics' });
  }
};

