import { Router } from 'express';
import { VoteController } from '../controllers/vote.controller';
import { authenticateUser } from '../middleware/auth';

const router = Router();
const voteController = new VoteController();

// Create or update a vote (requires authentication)
router.post('/', authenticateUser, voteController.createVote);

// Get vote counts for a post
router.get('/:postId', voteController.getVotes);

export default router; 