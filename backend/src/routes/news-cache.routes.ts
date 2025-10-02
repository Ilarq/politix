import { Router } from 'express';
import { NewsCacheController } from '../controllers/news-cache.controller';

const router = Router();
const newsCacheController = new NewsCacheController();

// Public endpoints for fetching cached news
router.get('/cached', newsCacheController.getCachedNews.bind(newsCacheController));
router.get('/latest', newsCacheController.getLatestNews.bind(newsCacheController));
router.get('/category/:category', newsCacheController.getNewsByCategory.bind(newsCacheController));

// Cache management endpoints
router.get('/cache/stats', newsCacheController.getCacheStats.bind(newsCacheController));
router.get('/cache/status', newsCacheController.getUpdateStatus.bind(newsCacheController));
router.post('/cache/update', newsCacheController.updateCache.bind(newsCacheController));
router.delete('/cache', newsCacheController.clearCache.bind(newsCacheController));

export default router;
