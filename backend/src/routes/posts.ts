import * as express from 'express';
import { PrismaClient } from '@prisma/client';
import { z } from 'zod';
import { RealtimeTracker } from '../services/realtime-tracker';

// Extend Express Request type
declare global {
  namespace Express {
    interface Request {
      user?: {
        id: string;
        username?: string;
        politicalAffiliation?: string;
      };
    }
  }
}

const router = express.Router();
const prisma = new PrismaClient();
const realtimeTracker = RealtimeTracker.getInstance();

// Validation schemas
const createPostSchema = z.object({
  title: z.string().min(1).max(200),
  content: z.string().min(1),
  type: z.enum(['NEWS', 'DISCUSSION', 'POLICY']),
  newsSource: z.string().optional(),
  newsUrl: z.string().url().optional(),
});

// Get all posts with pagination
router.get('/', async (req, res) => {
  try {
    const page = parseInt(req.query.page as string) || 1;
    const limit = parseInt(req.query.limit as string) || 10;
    const skip = (page - 1) * limit;

    const posts = await prisma.post.findMany({
      skip,
      take: limit,
      orderBy: { createdAt: 'desc' },
      include: {
        _count: {
          select: {
            votes: true,
            comments: true,
          },
        },
      },
    });

    const total = await prisma.post.count();

    return res.json({
      posts,
      pagination: {
        total,
        pages: Math.ceil(total / limit),
        current: page,
      },
    });
  } catch (error) {
    return res.status(500).json({ error: 'Failed to fetch posts' });
  }
});

// Get a single post by ID
router.get('/:id', async (req, res) => {
  try {
    const post = await prisma.post.findUnique({
      where: { id: req.params.id },
      include: {
        _count: {
          select: {
            votes: true,
            comments: true,
          },
        },
      },
    });

    if (!post) {
      return res.status(404).json({ error: 'Post not found' });
    }

    // Track discussion activity
    if (post.type === 'NEWS' || post.type === 'DISCUSSION') {
      const participantCount = post._count.comments + 1; // +1 for the post author
      realtimeTracker.trackDiscussionActivity(post.id, post.title, participantCount);
    }

    return res.json(post);
  } catch (error) {
    return res.status(500).json({ error: 'Failed to fetch post' });
  }
});

// Create a new post
router.post('/', async (req, res) => {
  try {
    const validatedData = createPostSchema.parse(req.body);
    const post = await prisma.post.create({
      data: {
        title: validatedData.title,
        content: validatedData.content,
        type: validatedData.type,
        newsSource: validatedData.newsSource,
        newsUrl: validatedData.newsUrl,
      },
    });
    return res.status(201).json(post);
  } catch (error) {
    if (error instanceof z.ZodError) {
      return res.status(400).json({ error: error.errors });
    }
    return res.status(500).json({ error: 'Failed to create post' });
  }
});

// Update a post
router.put('/:id', async (req, res) => {
  try {
    const validatedData = createPostSchema.partial().parse(req.body);
    const post = await prisma.post.update({
      where: { id: req.params.id },
      data: validatedData,
    });
    return res.json(post);
  } catch (error) {
    if (error instanceof z.ZodError) {
      return res.status(400).json({ error: error.errors });
    }
    return res.status(500).json({ error: 'Failed to update post' });
  }
});

// Delete a post
router.delete('/:id', async (req, res) => {
  try {
    await prisma.post.delete({
      where: { id: req.params.id },
    });
    return res.status(204).send();
  } catch (error) {
    return res.status(500).json({ error: 'Failed to delete post' });
  }
});

export default router; 