import { Request, Response } from 'express';
import { PrismaClient } from '@prisma/client';
import { z } from 'zod';

const prisma = new PrismaClient();

const voteSchema = z.object({
  postId: z.string(),
  value: z.number().refine((val: number) => val === 1 || val === -1, {
    message: 'Vote value must be either 1 or -1',
  }),
});

interface VoteCount {
  value: number;
  _count: number;
}

export class VoteController {
  async createVote(req: Request, res: Response) {
    try {
      if (!req.user) {
        console.error('Vote error: No user on request. Headers:', req.headers, 'Body:', req.body);
        return (res as any).status(401).json({ error: 'Unauthorized' });
      }

      let postId, value;
      try {
        ({ postId, value } = voteSchema.parse(req.body));
      } catch (parseError) {
        console.error('Vote error: Invalid request body', req.body, 'Error:', parseError);
        return (res as any).status(400).json({ error: 'Invalid request body', details: parseError });
      }

      // Check if post exists
      const post = await prisma.post.findUnique({ where: { id: postId } });
      if (!post) {
        console.error('Vote error: Post not found', postId);
        return (res as any).status(404).json({ error: 'Post not found' });
      }

      // Check if user has already voted
      const existingVote = await prisma.vote.findFirst({
        where: {
          userId: req.user.id,
          postId,
        },
      });

      if (existingVote) {
        // Update existing vote
        await prisma.vote.update({
          where: { id: existingVote.id },
          data: { value },
        });
      } else {
        // Create new vote
        await prisma.vote.create({
          data: {
            userId: req.user.id,
            postId,
            value,
          },
        });
      }

      // Get updated vote counts
      const votes = await prisma.vote.groupBy({
        by: ['value'],
        where: { postId },
        _count: true,
      });

      const upvotes = votes.find((v: VoteCount) => v.value === 1)?._count || 0;
      const downvotes = votes.find((v: VoteCount) => v.value === -1)?._count || 0;

      (res as any).json({ upvotes, downvotes });
    } catch (error) {
      if (error instanceof z.ZodError) {
        console.error('Vote error: Zod validation failed', error.errors, 'Body:', req.body);
        return (res as any).status(400).json({ error: error.errors });
      }
      console.error('Vote creation error:', error, 'Request body:', req.body, 'User:', req.user);
      (res as any).status(500).json({ error: 'Failed to create vote', details: error instanceof Error ? error.message : error });
    }
  }

  async getVotes(req: Request, res: Response) {
    try {
      const { postId } = req.params;

      // First check if the post exists
      const post = await prisma.post.findUnique({
        where: { id: postId }
      });

      if (!post) {
        return (res as any).status(404).json({ error: 'Post not found' });
      }

      const votes = await prisma.vote.groupBy({
        by: ['value'],
        where: { postId },
        _count: true,
      });

      const upvotes = votes.find((v: VoteCount) => v.value === 1)?._count || 0;
      const downvotes = votes.find((v: VoteCount) => v.value === -1)?._count || 0;

      (res as any).json({ upvotes, downvotes });
    } catch (error) {
      console.error('Get votes error:', error);
      (res as any).status(500).json({ error: 'Failed to get votes' });
    }
  }

  async getApprovalRating(_req: Request, res: Response) {
    try {
      // Get votes only from the approval rating post
      let approvalPost = await prisma.post.findFirst({
        where: { 
          title: 'Overall Approval Rating',
          type: 'POLICY'
        }
      });

      let approve = 0;
      let disapprove = 0;

      if (approvalPost) {
        const votes = await prisma.vote.groupBy({
          by: ['value'],
          where: { postId: approvalPost.id },
          _count: true,
        });

        approve = votes.find((v: any) => v.value === 1)?._count || 0;
        disapprove = votes.find((v: any) => v.value === -1)?._count || 0;
      }
      
      const total = approve + disapprove;
      const percentage = total > 0 ? Math.round((approve / total) * 100) : 0;

      (res as any).json({ 
        approve, 
        disapprove, 
        percentage,
        total 
      });
    } catch (error) {
      console.error('Get approval rating error:', error);
      (res as any).status(500).json({ error: 'Failed to get approval rating' });
    }
  }

  async voteApprovalRating(req: Request, res: Response) {
    try {
      if (!req.user) {
        return (res as any).status(401).json({ error: 'Unauthorized' });
      }

      const { value } = req.body;
      if (value !== 1 && value !== -1) {
        return (res as any).status(400).json({ error: 'Invalid vote value' });
      }

      // Create or find the approval rating post
      let approvalPost = await prisma.post.findFirst({
        where: { 
          title: 'Community Presidential Approval',
          type: 'POLICY'
        }
      });

      if (!approvalPost) {
        approvalPost = await prisma.post.create({
          data: {
            title: 'Community Presidential Approval',
            content: 'This post tracks the community presidential approval rating based on user votes.',
            type: 'POLICY'
          }
        });
      }

      // Check if user has already voted on approval rating
      const existingVote = await prisma.vote.findFirst({
        where: {
          userId: req.user.id,
          postId: approvalPost.id,
        },
      });

      if (existingVote) {
        // Update existing vote
        await prisma.vote.update({
          where: { id: existingVote.id },
          data: { value },
        });
      } else {
        // Create new vote
        await prisma.vote.create({
          data: {
            userId: req.user.id,
            postId: approvalPost.id,
            value,
          },
        });
      }

      // Get updated approval rating from the approval post only
      const votes = await prisma.vote.groupBy({
        by: ['value'],
        where: { postId: approvalPost.id },
        _count: true,
      });

      const approve = votes.find((v: VoteCount) => v.value === 1)?._count || 0;
      const disapprove = votes.find((v: VoteCount) => v.value === -1)?._count || 0;
      
      const total = approve + disapprove;
      const percentage = total > 0 ? Math.round((approve / total) * 100) : 0;

      (res as any).json({ 
        approve, 
        disapprove, 
        percentage,
        total 
      });
    } catch (error) {
      console.error('Vote approval rating error:', error);
      (res as any).status(500).json({ error: 'Failed to vote on approval rating' });
    }
  }

  async getHotTopic(_req: Request, res: Response) {
    try {
      // Get all news posts with their comment counts
      const posts = await prisma.post.findMany({
        where: { type: 'NEWS' },
        include: {
          _count: {
            select: {
              votes: true,
              comments: true,
            },
          },
        },
        orderBy: { createdAt: 'desc' },
        take: 50, // Limit to recent posts for performance
      });

      // Calculate vote counts for display but sort by comments
      const postsWithCounts = await Promise.all(
        posts.map(async (post) => {
          const upvotes = await prisma.vote.count({
            where: { postId: post.id, value: 1 }
          });
          const downvotes = await prisma.vote.count({
            where: { postId: post.id, value: -1 }
          });
          const totalVotes = upvotes - downvotes;

          return {
            id: post.id,
            title: post.title,
            content: post.content,
            source: post.newsSource || 'Unknown',
            url: post.newsUrl || '#',
            publishedAt: post.createdAt.toISOString(),
            upvotes,
            downvotes,
            totalVotes,
            commentCount: post._count.comments,
          };
        })
      );

      // Sort by comment count (highest first) - this determines hot topic
      postsWithCounts.sort((a, b) => b.commentCount - a.commentCount);

      // Return the post with the most comments
      const hotTopic = postsWithCounts[0] || null;

      (res as any).json({ hotTopic });
    } catch (error) {
      console.error('Get hot topic error:', error);
      (res as any).status(500).json({ error: 'Failed to get hot topic' });
    }
  }

  async getTop3Articles(_req: Request, res: Response) {
    try {
      // Get top 3 most upvoted posts from the past week
      const oneWeekAgo = new Date();
      oneWeekAgo.setDate(oneWeekAgo.getDate() - 7);
      
      const top3Articles = await prisma.post.findMany({
        where: {
          createdAt: {
            gte: oneWeekAgo
          },
          type: 'NEWS' // Only get news posts
        },
        include: {
          votes: true
        },
        orderBy: {
          votes: {
            _count: 'desc'
          }
        },
        take: 3
      });

      // Format the articles with upvote counts
      const formattedArticles = top3Articles.map((post: any) => {
        const upvotes = post.votes.filter((vote: any) => vote.value === 1).length;
        return {
          id: post.id,
          title: post.title,
          description: post.content.substring(0, 200) + '...', // Truncate content
          url: post.newsUrl || '#',
          publishedAt: post.createdAt,
          upvotes: upvotes,
          source: post.newsSource || 'Unknown'
        };
      });

      (res as any).json({ articles: formattedArticles });
    } catch (error) {
      console.error('Get top 3 articles error:', error);
      (res as any).status(500).json({ error: 'Failed to get top 3 articles' });
    }
  }

  // Removed voteTop3Article method - no article voting functionality

  // Removed getUserVoteStatus and getLivePollData methods - no article voting functionality

  async getUserApprovalVote(req: Request, res: Response) {
    try {
      if (!req.user) {
        return (res as any).status(401).json({ error: 'Unauthorized' });
      }

      // Find the approval rating post
      const approvalPost = await prisma.post.findFirst({
        where: { 
          title: 'Overall Approval Rating',
          type: 'POLICY'
        }
      });

      if (!approvalPost) {
        return (res as any).json({ vote: null });
      }

      // Find the user's approval vote for this specific post
      const userVote = await prisma.vote.findFirst({
        where: {
          userId: req.user.id,
          postId: approvalPost.id, // Approval votes are stored with the approval post ID
        },
        orderBy: {
          createdAt: 'desc'
        }
      });

      (res as any).json({ vote: userVote?.value || null });
    } catch (error) {
      console.error('Get user approval vote error:', error);
      (res as any).status(500).json({ error: 'Failed to get user approval vote' });
    }
  }
} 