import { Router } from 'express';
import { PrismaClient } from '@prisma/client';
import { authenticateUser } from '../middleware/auth';

const router = Router();
const prisma = new PrismaClient();

// Create or update user profile
router.post('/profile', async (req, res) => {
  try {
    const { clerkId, email, username, politicalAffiliation } = req.body;

    if (!clerkId || !email || !username) {
      return res.status(400).json({ error: 'Missing required fields' });
    }

    // Check if username is already taken
    const existingUser = await prisma.user.findFirst({
      where: {
        OR: [
          { username },
          { clerkId }
        ]
      }
    });

    if (existingUser) {
      if (existingUser.clerkId === clerkId) {
        // Update existing user
        const updatedUser = await prisma.user.update({
          where: { clerkId },
          data: {
            username,
            email,
            politicalAffiliation
          }
        });
        return res.json(updatedUser);
      } else {
        return res.status(400).json({ error: 'Username already taken' });
      }
    }

    // Create new user
    const newUser = await prisma.user.create({
      data: {
        clerkId,
        email,
        username,
        politicalAffiliation
      }
    });

    res.json(newUser);
  } catch (error) {
    console.error('Profile creation error:', error);
    res.status(500).json({ error: 'Failed to create profile' });
  }
});

// Get user profile
router.get('/profile', authenticateUser, async (req, res) => {
  try {
    if (!req.user) {
      return res.status(401).json({ error: 'Unauthorized' });
    }

    const user = await prisma.user.findUnique({
      where: { clerkId: req.user.id }
    });

    if (!user) {
      return res.status(404).json({ error: 'Profile not found' });
    }

    res.json(user);
  } catch (error) {
    console.error('Get profile error:', error);
    res.status(500).json({ error: 'Failed to get profile' });
  }
});

export default router; 