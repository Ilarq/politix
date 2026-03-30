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
      (res as Response).status(401).json({ error: 'Unauthorized' });
    }
  };
};

async function ensureUserForClerkId(clerkUserId: string) {
  let user = await prisma.user.findUnique({ where: { id: clerkUserId } });
  if (user) return user;
  const username = await generateUniqueUsername();
  user = await prisma.user.create({
    data: {
      id: clerkUserId,
      clerkId: clerkUserId,
      username: username!,
      email: `${clerkUserId}@clerk.user`,
    },
  });
  return user;
}

/**
 * Use for routes called from Next.js API routes: Next verifies Clerk, then calls Express with
 * `x-internal-secret: INTERNAL_XP_SECRET` and `x-user-id: <Clerk user id>`.
 * Falls back to ClerkExpressRequireAuth for direct API clients (Bearer token).
 */
export function requireAuthOrInternal() {
  return async (req: Request, res: Response, next: NextFunction) => {
    // Trim: Vercel / dashboard env values often accidentally include trailing newlines.
    const configured = process.env.INTERNAL_XP_SECRET?.trim() ?? '';
    const secretHeader = String(req.headers['x-internal-secret'] ?? '').trim();
    const userIdHeader = String(req.headers['x-user-id'] ?? '').trim();
    const devBridgeHeader = (req.headers['x-dev-auth'] as string) || '';
    const isDev = process.env.NODE_ENV !== 'production';

    if (configured && secretHeader === configured && userIdHeader.startsWith('user_')) {
      try {
        const user = await ensureUserForClerkId(userIdHeader);
        req.user = {
          id: user.id,
          username: user.username,
          politicalAffiliation: user.politicalAffiliation || undefined,
        };
        req.headers['x-user-id'] = user.id;
        req.headers['x-username'] = user.username;
        return next();
      } catch (e) {
        console.error('[requireAuthOrInternal]', e);
        return (res as Response).status(500).json({ error: 'Failed to resolve user' });
      }
    }

    // Local development bridge: allow Next route handlers to pass verified user id
    // without requiring INTERNAL_XP_SECRET to be configured identically.
    if (isDev && devBridgeHeader === '1' && userIdHeader.startsWith('user_')) {
      try {
        const user = await ensureUserForClerkId(userIdHeader);
        req.user = {
          id: user.id,
          username: user.username,
          politicalAffiliation: user.politicalAffiliation || undefined,
        };
        req.headers['x-user-id'] = user.id;
        req.headers['x-username'] = user.username;
        return next();
      } catch (e) {
        console.error('[requireAuthOrInternal:dev-bridge]', e);
        return (res as Response).status(500).json({ error: 'Failed to resolve user' });
      }
    }

    return requireAuth()(req, res, next);
  };
}