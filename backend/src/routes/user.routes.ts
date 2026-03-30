import { Router, Request, Response } from 'express';
import { PrismaClient } from '@prisma/client';
import { requireAuth } from '../middleware/auth';
import { getTopThinkerBadge } from '../services/xp-service';

const router = Router();
const prisma = new PrismaClient();

// Extend Express Request type
declare module 'express' {
  interface Request {
    auth?: {
      userId: string;
    };
  }
}

// Test endpoint to verify authentication
router.get('/test-auth', requireAuth(), (req: Request, res: Response) => {
  return res.json({ message: 'Authentication working', auth: req.auth });
});

// Username validation function
const validateUsername = (username: string): { isValid: boolean; error?: string } => {
  // Check for empty or whitespace-only usernames
  if (!username || !username.trim()) {
    return { isValid: false, error: 'Username cannot be empty' };
  }

  // Check for spaces
  if (username.includes(' ')) {
    return { isValid: false, error: 'Username cannot contain spaces' };
  }

  // Check length
  if (username.length < 3) {
    return { isValid: false, error: 'Username must be at least 3 characters long' };
  }

  if (username.length > 20) {
    return { isValid: false, error: 'Username must be 20 characters or less' };
  }

  // Check for vulgar words (basic list - you can expand this)
  const vulgarWords = ['fuck', 'shit', 'bitch', 'ass', 'damn', 'hell', 'crap', 'stupid', 'idiot', 'moron'];
  const lowerUsername = username.toLowerCase();
  for (const word of vulgarWords) {
    if (lowerUsername.includes(word)) {
      return { isValid: false, error: 'Username contains inappropriate language' };
    }
  }

  // Check for special characters (only allow alphanumeric and underscores)
  if (!/^[a-zA-Z0-9_]+$/.test(username)) {
    return { isValid: false, error: 'Username can only contain letters, numbers, and underscores' };
  }

  return { isValid: true };
};

// Create or update user profile
router.post('/profile', requireAuth(), async (req: Request, res: Response) => {
  try {
    const { username, politicalAffiliation } = req.body;
    const clerkUserId = req.auth?.userId;

    if (!clerkUserId) {
      return res.status(401).json({ error: 'Unauthorized' });
    }

    if (!username) {
      return res.status(400).json({ error: 'Username is required' });
    }

    // Validate username
    const validation = validateUsername(username);
    if (!validation.isValid) {
      return res.status(400).json({ error: validation.error });
    }

    // Check if username is already taken by another user
    const existingUserWithUsername = await prisma.user.findFirst({
      where: {
        username,
        id: { not: clerkUserId }
      }
    });

    if (existingUserWithUsername) {
      return res.status(400).json({ error: 'Username already taken' });
    }

    // Check if current user exists
    const currentUser = await prisma.user.findUnique({
      where: { id: clerkUserId }
    });

    if (currentUser) {
      // Update existing user
      const updatedUser = await prisma.user.update({
        where: { id: clerkUserId },
        data: {
          username,
          politicalAffiliation: politicalAffiliation || currentUser.politicalAffiliation
        }
      });
      return res.json(updatedUser);
    } else {
      // Create new user with Clerk user ID as primary key
      const newUser = await prisma.user.create({
        data: {
          id: clerkUserId,
          clerkId: clerkUserId,
          email: `${clerkUserId}@clerk.user`,
          username,
          politicalAffiliation
        }
      });

      return res.json(newUser);
    }
  } catch (error) {
    console.error({
      error,
      message: error instanceof Error ? error.message : 'Unknown error',
      stack: error instanceof Error ? error.stack : undefined,
      code: error instanceof Error ? (error as { code?: string }).code : undefined
    });
    return res.status(500).json({ 
      error: 'Failed to create profile',
      details: process.env.NODE_ENV === 'development' ? (error instanceof Error ? error.message : 'Unknown error') : undefined
    });
  }
});

// Get user profile
router.get('/profile', requireAuth(), async (req: Request, res: Response) => {
  try {
    const clerkUserId = req.auth?.userId;
    if (!clerkUserId) {
      return res.status(401).json({ error: 'Unauthorized' });
    }

    const user = await prisma.user.findUnique({
      where: { id: clerkUserId }
    });

    if (!user) {
      return res.status(404).json({ error: 'Profile not found' });
    }

    return res.json(user);
  } catch (error) {
    return res.status(500).json({ error: 'Failed to get profile' });
  }
});

// PATCH /api/users/party - set or update party affiliation
router.patch('/party', requireAuth(), async (req: Request, res: Response) => {
  try {
    const { politicalAffiliation } = req.body;
    const userId = req.auth?.userId;
    if (!userId) return res.status(401).json({ error: 'Unauthorized' });
    if (!politicalAffiliation) return res.status(400).json({ error: 'Party is required' });
    const user = await prisma.user.upsert({
      where: { id: userId },
      update: { politicalAffiliation },
      create: {
        id: userId,
        clerkId: userId,
        username: `politix_${Math.floor(1000 + Math.random() * 9000)}`,
        email: `${userId}@clerk.user`,
        politicalAffiliation,
      },
    });
    return res.json({ politicalAffiliation: user.politicalAffiliation });
  } catch (error) {
    return res.status(500).json({ error: 'Failed to update party' });
  }
});

// GET /api/users/me - get current user's party
router.get('/me', requireAuth(), async (req: Request, res: Response) => {
  try {
    const userId = req.auth?.userId;
    if (!userId) return res.status(401).json({ error: 'Unauthorized' });
    const user = await prisma.user.findUnique({ where: { id: userId } });
    if (!user) return res.status(404).json({ error: 'User not found' });
    return res.json({ politicalAffiliation: user.politicalAffiliation, username: user.username });
  } catch (error) {
    return res.status(500).json({ error: 'Failed to fetch user' });
  }
});

// Get user level by user ID (public endpoint) - must come after /me route
router.get('/:userId/level', async (req: Request, res: Response) => {
  try {
    const { userId } = req.params;
    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: { level: true, totalUpvotesReceived: true },
    });

    if (!user) {
      return res.json({
        level: 1,
        totalUpvotesReceived: 0,
        badges: [getTopThinkerBadge(0)],
      });
    }

    return res.json({
      level: user.level,
      totalUpvotesReceived: user.totalUpvotesReceived,
      badges: [getTopThinkerBadge(user.totalUpvotesReceived)],
    });
  } catch (error) {
    return res.json({
      level: 1,
      totalUpvotesReceived: 0,
      badges: [getTopThinkerBadge(0)],
    });
  }
});

export default router; 