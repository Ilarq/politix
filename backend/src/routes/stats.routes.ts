import { Router } from 'express';
import { getPlatformStats } from '../controllers/stats.controller';

const router = Router();

// GET /api/stats/platform - get platform statistics
router.get('/platform', getPlatformStats);

export default router;

