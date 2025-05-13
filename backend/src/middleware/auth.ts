import { Request, Response, NextFunction } from 'express';
import { PrismaClient } from '@prisma/client';
import { clerkClient } from '@clerk/clerk-sdk-node';

const prisma = new PrismaClient();

export const authenticateUser = async (
  req: Request,
  res: Response,
  next: NextFunction
) => {
  try {
    const authHeader = req.headers.authorization;

    if (!authHeader) {
      return res.status(401).json({ error: 'No authorization header' });
    }

    const token = authHeader.split(' ')[1];
    if (!token) {
      return res.status(401).json({ error: 'No token provided' });
    }

    // Verify the session token with Clerk
    const session = await clerkClient.sessions.verifySession(token);
    if (!session) {
      return res.status(401).json({ error: 'Invalid token' });
    }

    // Get the user from the session
    const user = await clerkClient.users.getUser(session.userId);
    if (!user) {
      return res.status(401).json({ error: 'User not found' });
    }

    // Add the user to the request object
    req.user = {
      id: user.id,
      email: user.emailAddresses[0]?.emailAddress,
    };

    next();
  } catch (error) {
    console.error('Authentication error:', error);
    res.status(500).json({ error: 'Authentication failed' });
  }
}; 