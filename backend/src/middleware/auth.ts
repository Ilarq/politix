import { ClerkExpressRequireAuth } from '@clerk/clerk-sdk-node';
import { Request, Response, NextFunction } from 'express';
import { PrismaClient } from '@prisma/client';

// Express Request type is extended globally in types/express.d.ts

const prisma = new PrismaClient();
const clerkAuth = ClerkExpressRequireAuth();

// Helper to generate a unique username
async function generateUniqueUsername() {
  let username;
  let exists = true;
  while (exists) {
    username = 'politix_' + Math.floor(1000 + Math.random() * 9000); // politix_1234
    exists = !!(await prisma.user.findUnique({ where: { username } }));
  }
  return username;
}

// Export a function that returns the middleware
export const requireAuth = () => {
  return async (req: Request, res: Response, next: NextFunction) => {
    try {
      // Log incoming headers for debugging
      console.log('Incoming headers:', req.headers);

      // First run the Clerk auth middleware
      await new Promise<void>((resolve, reject) => {
        clerkAuth(req, res as any, (err?: any) => {
          if (err) reject(err);
          else resolve();
        });
      });

      // Get the user ID from the Clerk session
      const userId = req.auth?.userId;
      if (!userId) {
        return (res as any).status(401).json({ error: 'Unauthorized' });
      }

      // Find or create the user in our database
      let user = await prisma.user.findUnique({ where: { id: userId } });
      if (!user) {
        // Try to get email from Clerk JWT claims (if available)
        let email: string = `${userId}@clerk.user`;
        if (req.auth && typeof req.auth === 'object' && 'sessionClaims' in req.auth && req.auth.sessionClaims && typeof req.auth.sessionClaims === 'object') {
          const possibleEmail = (req.auth.sessionClaims as any).email;
          if (typeof possibleEmail === 'string' && possibleEmail.length > 0) {
            email = possibleEmail;
          }
        }
        const username = await generateUniqueUsername();
        user = await prisma.user.create({
          data: {
            id: userId,
            clerkId: userId,
            username: username!,
            email
          }
        });
      }
      req.user = {
        id: user.id,
        username: user.username,
        politicalAffiliation: user.politicalAffiliation || undefined
      };
      
      // Set headers for real-time tracking
      req.headers['x-user-id'] = user.id;
      req.headers['x-username'] = user.username;
      
      next();
    } catch (error) {
      console.error('Auth middleware error:', error);
      (res as Response).status(401).json({ error: 'Unauthorized' });
    }
  };
}; 