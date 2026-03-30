import { Router, Request, Response } from 'express';
import { PrismaClient } from '@prisma/client';
import { clerkClient } from '@clerk/clerk-sdk-node';
import { requireAuth } from '../middleware/auth';
import { RealtimeTracker } from '../services/realtime-tracker';
import { awardXP, XP_VALUES, applyAuthorUpvoteDelta } from '../services/xp-service';

// Express Request type is extended globally in types/express.d.ts

const router = Router();
const prisma = new PrismaClient();
const realtimeTracker = RealtimeTracker.getInstance();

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

function collectCommentUserIds(comments: any[]): string[] {
  const ids: string[] = [];
  for (const comment of comments) {
    if (comment?.userId) ids.push(comment.userId);
    if (Array.isArray(comment?.replies) && comment.replies.length > 0) {
      ids.push(...collectCommentUserIds(comment.replies));
    }
  }
  return ids;
}

function attachCommentAuthorImages(comments: any[], imageMap: Map<string, string>): any[] {
  return comments.map((comment) => {
    const authorImageUrl = comment?.userId ? imageMap.get(comment.userId) ?? null : null;
    return {
      ...comment,
      authorImageUrl,
      user: comment?.user ? { ...comment.user, imageUrl: authorImageUrl } : comment.user,
      replies: Array.isArray(comment?.replies)
        ? attachCommentAuthorImages(comment.replies, imageMap)
        : [],
    };
  });
}

// Recursive function to fetch all nested replies
async function fetchCommentsWithReplies(postId: string, parentId: string | null = null): Promise<any[]> {
  const comments = await prisma.comment.findMany({
    where: { 
      postId,
      parentId
    },
    select: {
      id: true,
      content: true,
      createdAt: true,
      userId: true,
      user: { select: { username: true, politicalAffiliation: true } },
      votes: {
        select: {
          value: true,
        },
      },
      parent: {
        select: {
          id: true,
          user: { select: { username: true } }
        }
      },
    },
    orderBy: { createdAt: 'asc' },
  });

  // For each comment, recursively fetch its replies
  const commentsWithReplies = await Promise.all(
    comments.map(async (comment) => {
      const replies = await fetchCommentsWithReplies(postId, comment.id);
      return {
        ...comment,
        replies
      };
    })
  );

  return commentsWithReplies;
}

// Get all comments for a post (including replies)
router.get('/post/:postId', async (req: Request, res: Response) => {
  try {
    const { postId } = req.params;
    const comments = await fetchCommentsWithReplies(postId, null);
    const userIds = collectCommentUserIds(comments);
    const imageMap = await getClerkImageMap(userIds);
    const commentsWithImages = attachCommentAuthorImages(comments, imageMap);
    return res.json(commentsWithImages);
  } catch (error) {
    return res.status(500).json({ error: 'Failed to fetch comments' });
  }
});

// Create a comment for a post (requires auth)
router.post('/post/:postId', requireAuth(), async (req: Request, res: Response) => {
  try {
    const { postId } = req.params;
    const { content } = req.body;
    const userId = req.user?.id;
    if (!userId) return res.status(401).json({ error: 'Unauthorized' });
    if (!content || !content.trim()) return res.status(400).json({ error: 'Content is required' });
    
    // Find the discussion for this post (try both postId and articleId)
    const discussion = await prisma.discussion.findFirst({
      where: {
        OR: [
          { postId: postId },
          { articleId: postId }
        ]
      }
    });



    const comment = await prisma.comment.create({
      data: {
        content,
        postId,
        userId,
        discussionId: discussion?.id || null,
      },
      include: {
        user: { select: { username: true, politicalAffiliation: true } },
      },
    });

    // Track discussion activity
    const post = await prisma.post.findUnique({
      where: { id: postId },
      select: { title: true, type: true, _count: { select: { comments: true } } }
    });

    if (post && (post.type === 'NEWS' || post.type === 'DISCUSSION')) {
      const participantCount = post._count.comments + 1; // +1 for the post author
      realtimeTracker.trackDiscussionActivity(postId, post.title, participantCount);
    }

    try {
      await awardXP(userId, XP_VALUES.POST_ARGUMENT);
    } catch (xpError) {
      // Silently fail if XP awarding fails
    }

    const imageMap = await getClerkImageMap([userId]);
    const authorImageUrl = imageMap.get(userId) ?? null;
    return res.status(201).json({
      ...comment,
      authorImageUrl,
      user: comment.user ? { ...comment.user, imageUrl: authorImageUrl } : comment.user,
    });
  } catch (error) {
    return res.status(500).json({ error: 'Failed to create comment' });
  }
});

// Create a reply to a comment (requires auth)
router.post('/reply/:commentId', requireAuth(), async (req: Request, res: Response) => {
  try {
    const { commentId } = req.params;
    const { content } = req.body;
    const userId = req.user?.id;
    if (!userId) return res.status(401).json({ error: 'Unauthorized' });
    if (!content || !content.trim()) return res.status(400).json({ error: 'Content is required' });

    // Get the parent comment to get the postId and discussionId
    const parentComment = await prisma.comment.findUnique({
      where: { id: commentId },
      select: { postId: true, discussionId: true }
    });

    if (!parentComment) {
      return res.status(404).json({ error: 'Parent comment not found' });
    }

    const reply = await prisma.comment.create({
      data: {
        content,
        postId: parentComment.postId,
        userId,
        parentId: commentId,
        discussionId: parentComment.discussionId,
      },
      include: {
        user: { select: { username: true, politicalAffiliation: true } },
      },
    });

    // Track discussion activity for replies too
    const post = await prisma.post.findUnique({
      where: { id: parentComment.postId },
      select: { title: true, type: true, _count: { select: { comments: true } } }
    });

    if (post && (post.type === 'NEWS' || post.type === 'DISCUSSION')) {
      const participantCount = post._count.comments + 1; // +1 for the post author
      realtimeTracker.trackDiscussionActivity(parentComment.postId, post.title, participantCount);
    }

    try {
      await awardXP(userId, XP_VALUES.POST_ARGUMENT);
    } catch (xpError) {
      // Silently fail if XP awarding fails
    }

    const imageMap = await getClerkImageMap([userId]);
    const authorImageUrl = imageMap.get(userId) ?? null;
    return res.status(201).json({
      ...reply,
      authorImageUrl,
      user: reply.user ? { ...reply.user, imageUrl: authorImageUrl } : reply.user,
    });
  } catch (error) {
    return res.status(500).json({ error: 'Failed to create reply' });
  }
});

// Comment voting endpoints
router.post('/:commentId/vote', requireAuth(), async (req: Request, res: Response) => {
  try {
    const { commentId } = req.params;
    const { value } = req.body;
    const userId = req.user?.id;
    if (!userId) return res.status(401).json({ error: 'Unauthorized' });
    if (value !== 1 && value !== -1) return res.status(400).json({ error: 'Vote value must be 1 or -1' });

    // Check if comment exists
    const comment = await prisma.comment.findUnique({ where: { id: commentId } });
    if (!comment) return res.status(404).json({ error: 'Comment not found' });

    const existingVote = await prisma.vote.findFirst({
      where: { userId, commentId },
    });
    const previousValue = existingVote?.value ?? null;

    if (existingVote) {
      await prisma.vote.update({
        where: { id: existingVote.id },
        data: { value },
      });
    } else {
      await prisma.vote.create({
        data: { userId, commentId, value },
      });
    }

    try {
      await applyAuthorUpvoteDelta({
        authorId: comment.userId,
        voterId: userId,
        previousValue,
        newValue: value,
      });
    } catch {
      // ignore XP errors
    }

    // Get updated vote counts
    const votes = await prisma.vote.groupBy({
      by: ['value'],
      where: { commentId },
      _count: true,
    });
    const upvotes = votes.find((v: any) => v.value === 1)?._count || 0;
    const downvotes = votes.find((v: any) => v.value === -1)?._count || 0;
    return res.json({ upvotes, downvotes });
  } catch (error) {
    return res.status(500).json({ error: 'Failed to vote on comment' });
  }
});

router.get('/:commentId/votes', async (req: Request, res: Response) => {
  try {
    const { commentId } = req.params;
    // Check if comment exists
    const comment = await prisma.comment.findUnique({ where: { id: commentId } });
    if (!comment) return res.status(404).json({ error: 'Comment not found' });
    const votes = await prisma.vote.groupBy({
      by: ['value'],
      where: { commentId },
      _count: true,
    });
    const upvotes = votes.find((v: any) => v.value === 1)?._count || 0;
    const downvotes = votes.find((v: any) => v.value === -1)?._count || 0;
    return res.json({ upvotes, downvotes });
  } catch (error) {
    return res.status(500).json({ error: 'Failed to get comment votes' });
  }
});

// Delete a comment (requires auth)
router.delete('/:commentId', requireAuth(), async (req: Request, res: Response) => {
  try {
    const { commentId } = req.params;
    const userId = req.user?.id;
    if (!userId) return res.status(401).json({ error: 'Unauthorized' });

    // Check if comment exists and belongs to user
    const comment = await prisma.comment.findUnique({
      where: { id: commentId },
    });

    if (!comment) return res.status(404).json({ error: 'Comment not found' });
    if (comment.userId !== userId) return res.status(403).json({ error: 'Not authorized to delete this comment' });

    await prisma.comment.delete({
      where: { id: commentId },
    });

    return res.status(204).send();
  } catch (error) {
    return res.status(500).json({ error: 'Failed to delete comment' });
  }
});

// Edit a comment (requires auth)
router.patch('/:commentId', requireAuth(), async (req: Request, res: Response) => {
  try {
    const { commentId } = req.params;
    const { content, discussionId } = req.body;
    const userId = req.user?.id;
    if (!userId) return res.status(401).json({ error: 'Unauthorized' });

    // Check if comment exists and belongs to user
    const comment = await prisma.comment.findUnique({
      where: { id: commentId },
    });

    if (!comment) return res.status(404).json({ error: 'Comment not found' });
    if (comment.userId !== userId) return res.status(403).json({ error: 'Not authorized to edit this comment' });

    // Prepare update data
    const updateData: any = {};
    if (content !== undefined) {
      if (!content || !content.trim()) return res.status(400).json({ error: 'Content is required' });
      updateData.content = content;
    }
    if (discussionId !== undefined) {
      updateData.discussionId = discussionId;
    }

    const updatedComment = await prisma.comment.update({
      where: { id: commentId },
      data: updateData,
      include: {
        user: { select: { username: true, politicalAffiliation: true } },
      },
    });

    const imageMap = await getClerkImageMap([updatedComment.userId]);
    const authorImageUrl = imageMap.get(updatedComment.userId) ?? null;
    return res.json({
      ...updatedComment,
      authorImageUrl,
      user: updatedComment.user ? { ...updatedComment.user, imageUrl: authorImageUrl } : updatedComment.user,
    });
  } catch (error) {
    return res.status(500).json({ error: 'Failed to edit comment' });
  }
});

export default router;