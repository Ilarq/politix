import * as express from 'express';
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
import { requireAuthOrInternal } from '../middleware/auth';
import { DebateArgumentsController } from '../controllers/debate-arguments.controller';

const router = express.Router();

const debateArgumentsController = new DebateArgumentsController();

// Public routes
router.get('/active', getActiveDebate);
// Static paths before `/:debateId` so `arguments` is never captured as a debate id
router.get('/arguments', debateArgumentsController.list);
router.get('/:debateId/state', getDebateState);

// Protected routes
router.post('/', createDebate);
router.post('/create', createDebate);
router.post('/arguments', requireAuthOrInternal(), debateArgumentsController.create);
router.post('/:debateId/submit-hook', submitHook);
router.post('/:debateId/vote-submission', voteSubmission);
router.post('/:debateId/join', joinDebate);
router.post('/:debateId/submit-message', submitMessage);
router.post('/:debateId/vote-keep-swap', voteKeepSwap);

// Community submissions (debate arguments) — vote/delete
router.post('/arguments/:argumentId/vote', requireAuthOrInternal(), debateArgumentsController.vote);
router.delete('/arguments/:argumentId', requireAuthOrInternal(), debateArgumentsController.remove);

// TESTING: Reset debate
router.post('/:debateId/reset', resetDebate);

export default router;