import { Router } from 'express';
import { PrismaClient } from '@prisma/client';
import { clerkClient } from '@clerk/clerk-sdk-node';
import { requireAuth } from '../middleware/auth';

const router = Router();
const prisma = new PrismaClient();

async function getClerkImageMap(userIds: string[]): Promise<Map<string, string>> {
  const uniqueUserIds = Array.from(
    new Set(
      userIds
        .map((id) => String(id).trim())
        .filter((id) => id.startsWith('user_'))
    )
  );
  const imageMap = new Map<string, string>();
  const chunk = <T,>(arr: T[], size: number) => {
    const out: T[][] = [];
    for (let i = 0; i < arr.length; i += size) out.push(arr.slice(i, i + size));
    return out;
  };

  for (const batch of chunk(uniqueUserIds, 100)) {
    try {
      const res = await clerkClient.users.getUserList({ userId: batch });
      const list = (
        Array.isArray(res) ? res : (res as { data?: unknown[] }).data ?? []
      ) as Array<{ id: string; imageUrl?: string | null }>;
      for (const u of list) {
        if (u.imageUrl) imageMap.set(u.id, u.imageUrl);
      }
    } catch {
      await Promise.all(
        batch.map(async (id) => {
          try {
            const clerkUser = await clerkClient.users.getUser(id);
            if (clerkUser.imageUrl) imageMap.set(id, clerkUser.imageUrl);
          } catch {
            // Ignore missing/inaccessible Clerk users; UI will fallback to initials.
          }
        })
      );
    }
  }
  return imageMap;
}

// Get user's discussions
router.get('/user', requireAuth(), async (req, res) => {
  try {
    const userId = req.user?.id;
    if (!userId) {
      return res.status(401).json({ error: 'Unauthorized' });
    }

    // Get discussions where user is either the creator OR a participant (for backward compatibility)
    const discussions = await prisma.discussion.findMany({
      where: {
        OR: [
          { userId: userId }, // User created the discussion (old system)
          {
            participants: {
              some: {
                userId: userId // User is a participant in the discussion (new system)
              }
            }
          }
        ]
      },
      orderBy: [
        { pinned: 'desc' },
        { updatedAt: 'desc' }
      ]
    });

    // Get comment counts and top comment for each discussion
    const discussionsWithCounts = await Promise.all(
      discussions.map(async (discussion) => {
        let commentCount = 0;
        let topComment = null;
        
        if (discussion.postId) {
          // Count comments for post-based discussions
          commentCount = await prisma.comment.count({
            where: { postId: discussion.postId }
          });
          
          // Get the most upvoted comment
          if (commentCount > 0) {
            const comments = await prisma.comment.findMany({
              where: { postId: discussion.postId },
              include: {
                user: {
                  select: {
                    username: true,
                    politicalAffiliation: true
                  }
                },
                votes: true
              },
              orderBy: {
                createdAt: 'desc'
              },
              take: 10 // Get recent comments to find most upvoted
            });
            
            // Find the comment with most upvotes
            if (comments.length > 0) {
              topComment = comments.reduce((top, comment) => {
                const upvotes = comment.votes.filter(v => v.value === 1).length;
                const topUpvotes = top.votes.filter(v => v.value === 1).length;
                return upvotes > topUpvotes ? comment : top;
              });
              
              // Format the top comment
              topComment = {
                id: topComment.id,
                content: topComment.content,
                createdAt: topComment.createdAt,
                userId: topComment.userId,
                user: topComment.user,
                upvotes: topComment.votes.filter(v => v.value === 1).length,
                downvotes: topComment.votes.filter(v => v.value === -1).length
              };
            }
          }
        } else if (discussion.articleId) {
          // Count comments for article-based discussions
          commentCount = await prisma.comment.count({
            where: { postId: discussion.articleId }
          });
          
          // Get the most upvoted comment
          if (commentCount > 0) {
            const comments = await prisma.comment.findMany({
              where: { postId: discussion.articleId },
              include: {
                user: {
                  select: {
                    username: true,
                    politicalAffiliation: true
                  }
                },
                votes: true
              }
              // Remove the take limit and orderBy to get ALL comments
            });
            
            // Find the comment with most upvotes from ALL comments
            if (comments.length > 0) {
              topComment = comments.reduce((top, comment) => {
                const upvotes = comment.votes.filter(v => v.value === 1).length;
                const topUpvotes = top.votes.filter(v => v.value === 1).length;
                return upvotes > topUpvotes ? comment : top;
              });
              
              // Format the top comment
              topComment = {
                id: topComment.id,
                content: topComment.content,
                createdAt: topComment.createdAt,
                userId: topComment.userId,
                user: topComment.user,
                upvotes: topComment.votes.filter(v => v.value === 1).length,
                downvotes: topComment.votes.filter(v => v.value === -1).length
              };
            }
          }
        }
        
        return {
          ...discussion,
          commentCount,
          topComment
        };
      })
    );

    const discussionAuthorIds = discussionsWithCounts.map((discussion) => discussion.userId);
    const topCommentAuthorIds = discussionsWithCounts
      .map((discussion: any) => discussion.topComment?.userId)
      .filter((id: string | undefined): id is string => Boolean(id));
    const imageMap = await getClerkImageMap([...discussionAuthorIds, ...topCommentAuthorIds]);

    // Transform the data to match frontend expectations
    const transformedDiscussions = discussionsWithCounts.map((discussion: any) => {
      const authorImageUrl = discussion.userId ? imageMap.get(discussion.userId) ?? null : null;
      const topCommentAuthorImageUrl = discussion.topComment?.userId
        ? imageMap.get(discussion.topComment.userId) ?? null
        : null;
      const normalizedTopComment = discussion.topComment
        ? {
            ...discussion.topComment,
            authorImageUrl: topCommentAuthorImageUrl,
            user: discussion.topComment.user
              ? { ...discussion.topComment.user, imageUrl: topCommentAuthorImageUrl }
              : discussion.topComment.user,
          }
        : null;

      return {
        id: discussion.id,
        title: discussion.title,
        description: discussion.description,
        type: 'article', // Always return as article type
        articleId: discussion.articleId,
        article_id: discussion.articleId, // Also include snake_case for backward compatibility
        postId: discussion.postId,
        pinned: discussion.pinned, // Include pinned status
        userId: discussion.userId, // Include user ID for ownership check
        user_id: discussion.userId, // Also include snake_case for backward compatibility
        authorImageUrl,
        createdAt: discussion.createdAt,
        created_at: discussion.createdAt, // Also include snake_case for backward compatibility
        commentCount: discussion.commentCount,
        comment_count: discussion.commentCount, // Also include snake_case for backward compatibility
        topComment: normalizedTopComment,
        top_comment: normalizedTopComment // Also include snake_case for backward compatibility
      };
    });

    return res.json(transformedDiscussions);
  } catch (error) {
    return res.status(500).json({ error: 'Failed to fetch discussions' });
  }
});

// Create a new discussion
router.post('/', requireAuth(), async (req, res) => {
  try {
    const userId = req.user?.id;
    if (!userId) {
      return res.status(401).json({ error: 'Unauthorized' });
    }

    const { title, description, type, articleId, postId } = req.body;

    if (!title || !type) {
      return res.status(400).json({ error: 'Title and type are required' });
    }

    // Check if discussion already exists for this user and article
    const existingDiscussion = await prisma.discussion.findFirst({
      where: {
        userId: userId,
        articleId: articleId || postId // Support both articleId and postId for backward compatibility
      }
    });

    if (existingDiscussion) {
      return res.status(409).json({ error: 'Discussion already exists' });
    }

    const discussion = await prisma.discussion.create({
      data: {
        title,
        description,
        type: 'ARTICLE', // Always use ARTICLE type for consistency
        articleId: articleId || postId, // Use articleId if provided, fallback to postId
        postId: null,
        userId,
        participants: {
          create: {
            userId: userId // Automatically add creator as participant
          }
        }
      },
      include: {
        _count: {
          select: {
            comments: true
          }
        }
      }
    });

    const response = {
      id: discussion.id,
      title: discussion.title,
      description: discussion.description,
      type: 'article',
      articleId: discussion.articleId,
      postId: null,
      pinned: discussion.pinned, // Include pinned status
      createdAt: discussion.createdAt,
      commentCount: discussion._count.comments
    };
    
    // Award XP for creating a discussion
    try {
      const { awardXP, XP_VALUES } = await import('../services/xp-service');
      await awardXP(userId, XP_VALUES.CREATE_DISCUSSION);
    } catch (xpError) {
      // Silently fail if XP awarding fails
    }
    
    return res.status(201).json(response);
  } catch (error) {
    return res.status(500).json({ error: 'Failed to create discussion' });
  }
});

// Join a discussion
router.post('/:id/join', requireAuth(), async (req, res) => {
  try {
    const { id } = req.params;
    const userId = req.user?.id;

    if (!userId) {
      return res.status(401).json({ error: 'Unauthorized' });
    }

    // Check if discussion exists
    const discussion = await prisma.discussion.findUnique({
      where: { id }
    });

    if (!discussion) {
      return res.status(404).json({ error: 'Discussion not found' });
    }

    // Check if user is already a participant
    const existingParticipant = await prisma.discussionParticipant.findUnique({
      where: {
        discussionId_userId: {
          discussionId: id,
          userId: userId
        }
      }
    });

    if (existingParticipant) {
      return res.status(200).json({ message: 'Already a participant' });
    }

    // Add user as participant
    await prisma.discussionParticipant.create({
      data: {
        discussionId: id,
        userId: userId
      }
    });

    // Award XP for joining a discussion (if it's a private discussion)
    try {
      // Note: We can filter by private discussion via prisma.discussion.findUnique when needed
      // For now, we'll award XP for any discussion join
      const { awardXP, XP_VALUES } = await import('../services/xp-service');
      await awardXP(userId, XP_VALUES.JOIN_PRIVATE_DISCUSSION);
    } catch (xpError) {
      // Silently fail if XP awarding fails
    }

    return res.status(201).json({ message: 'Successfully joined discussion' });
  } catch (error) {
    return res.status(500).json({ error: 'Failed to join discussion' });
  }
});

// Get discussion by ID
router.get('/:id', async (req, res) => {
  try {
    const { id } = req.params;

    const discussion = await prisma.discussion.findUnique({
      where: { id },
      include: {
        _count: {
          select: {
            comments: true
          }
        }
      }
    });

    if (!discussion) {
      return res.status(404).json({ error: 'Discussion not found' });
    }

    return res.json({
      id: discussion.id,
      title: discussion.title,
      description: discussion.description,
      type: 'article', // Always return as article type
      articleId: discussion.articleId,
      postId: discussion.postId,
      pinned: discussion.pinned, // Include pinned status
      createdAt: discussion.createdAt,
      commentCount: discussion._count.comments
    });
  } catch (error) {
    return res.status(500).json({ error: 'Failed to fetch discussion' });
  }
});

// Leave discussion (remove user from participants)
router.delete('/:id', requireAuth(), async (req, res) => {
  try {
    const userId = req.user?.id;
    if (!userId) {
      return res.status(401).json({ error: 'Unauthorized' });
    }

    const { id } = req.params;

    // Check if discussion exists
    const discussion = await prisma.discussion.findUnique({
      where: { id }
    });

    if (!discussion) {
      return res.status(404).json({ error: 'Discussion not found' });
    }

    // Check if user is a participant
    const participant = await prisma.discussionParticipant.findUnique({
      where: {
        discussionId_userId: {
          discussionId: id,
          userId: userId
        }
      }
    });

    if (!participant) {
      return res.status(404).json({ error: 'You are not a participant in this discussion' });
    }

    // Remove user from participants
    await prisma.discussionParticipant.delete({
      where: {
        discussionId_userId: {
          discussionId: id,
          userId: userId
        }
      }
    });

    return res.json({ message: 'Discussion left successfully' });
  } catch (error) {
    return res.status(500).json({ error: 'Failed to leave discussion' });
  }
});

// Delete discussion entirely (only for creators)
router.delete('/:id/delete', requireAuth(), async (req, res) => {
  try {
    const userId = req.user?.id;
    if (!userId) {
      return res.status(401).json({ error: 'Unauthorized' });
    }

    const { id } = req.params;

    // Check if discussion exists and belongs to user (creator only)
    const discussion = await prisma.discussion.findFirst({
      where: {
        id: id,
        userId: userId
      }
    });

    if (!discussion) {
      return res.status(404).json({ error: 'Discussion not found or you do not have permission to delete it' });
    }

    // Delete all participants first
    await prisma.discussionParticipant.deleteMany({
      where: { discussionId: id }
    });

    // Delete the discussion
    await prisma.discussion.delete({
      where: { id }
    });

    return res.json({ message: 'Discussion deleted successfully' });
  } catch (error) {
    return res.status(500).json({ error: 'Failed to delete discussion' });
  }
});

// Pin/unpin a discussion
router.patch('/:discussionId/pin', requireAuth(), async (req, res) => {
  try {
    const { discussionId } = req.params;
    const { pinned } = req.body;
    const userId = req.user?.id;

    if (!userId) {
      return res.status(401).json({ error: 'Unauthorized' });
    }

    // Check if discussion exists and belongs to user
    const discussion = await prisma.discussion.findFirst({
      where: {
        id: discussionId,
        userId: userId
      }
    });

    if (!discussion) {
      return res.status(404).json({ error: 'Discussion not found or not authorized' });
    }

    // Update pinned status
    const updatedDiscussion = await prisma.discussion.update({
      where: { id: discussionId },
      data: { pinned: pinned }
    });

    return res.json(updatedDiscussion);
  } catch (error) {
    return res.status(500).json({ error: 'Internal server error' });
  }
});

export default router;
