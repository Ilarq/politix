import * as express from 'express';
// import { requireAuth } from '../middleware/auth'; // Unused for now
import {
  createDebate,
  getActiveDebate,
  getDebateState,
  submitHook,
  voteSubmission,
  joinDebate,
  submitMessage,
  voteKeepSwap,
  resetDebate
} from '../controllers/debate.controller';

const router = express.Router();

// Public routes
router.get('/active', getActiveDebate);
router.get('/:debateId/state', getDebateState);

// Protected routes
router.post('/', createDebate);
router.post('/create', createDebate);
router.post('/:debateId/submit-hook', submitHook);
router.post('/:debateId/vote-submission', voteSubmission);
router.post('/:debateId/join', joinDebate);
router.post('/:debateId/submit-message', submitMessage);
router.post('/:debateId/vote-keep-swap', voteKeepSwap);

// TESTING: Reset debate
router.post('/:debateId/reset', resetDebate);

export default router;