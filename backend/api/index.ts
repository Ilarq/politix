import { VercelRequest, VercelResponse } from '@vercel/node';
import dotenv from 'dotenv';
import app from '../src/app';

// Load environment variables
dotenv.config();

// Verify Clerk environment variables
if (!process.env.CLERK_SECRET_KEY) {
  console.error('Missing CLERK_SECRET_KEY environment variable');
}

console.log('CLERK_SECRET_KEY loaded:', !!process.env.CLERK_SECRET_KEY);

// Export the Express app as a Vercel serverless function
export default async function handler(req: VercelRequest, res: VercelResponse) {
  return app(req, res);
}
