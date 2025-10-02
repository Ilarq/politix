import { Router, Request, Response } from 'express';
import { VoteController } from '../controllers/vote.controller';
import { requireAuth } from '../middleware/auth';

const router = Router();
const voteController = new VoteController();

// Create or update a vote (requires authentication)
router.post('/', requireAuth(), async (req: Request, res: Response) => {
  await voteController.createVote(req, res);
});

// Get overall approval rating from all votes
router.get('/approval-rating', async (req: Request, res: Response) => {
  await voteController.getApprovalRating(req, res);
});

// Vote on overall approval rating
router.post('/approval-rating', requireAuth(), async (req: Request, res: Response) => {
  await voteController.voteApprovalRating(req, res);
});

// Get user's current approval vote
router.get('/user-approval-vote', requireAuth(), async (req: Request, res: Response) => {
  await voteController.getUserApprovalVote(req, res);
});

// Get hot topic based on votes
router.get('/hot-topic', async (req: Request, res: Response) => {
  await voteController.getHotTopic(req, res);
});

// Get top 3 articles for static display (no voting)
router.get('/top3', async (req: Request, res: Response) => {
  await voteController.getTop3Articles(req, res);
});

// Removed voting endpoints - no article voting functionality

// Get vote counts for a post
router.get('/:postId', async (req: Request, res: Response) => {
  await voteController.getVotes(req, res);
});

export default router; 