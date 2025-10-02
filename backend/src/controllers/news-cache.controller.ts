import { Request, Response } from 'express';
import { NewsCacheService } from '../services/news-cache';

export class NewsCacheController {
  private newsCacheService: NewsCacheService;

  constructor() {
    this.newsCacheService = NewsCacheService.getInstance();
  }

  /**
   * Get cached news articles with optional filtering
   * GET /api/news/cached?category=politics&limit=20&offset=0
   */
  public async getCachedNews(req: Request, res: Response): Promise<void> {
    try {
      const { category, limit, offset } = req.query;

      const options = {
        category: category as string | undefined,
        limit: limit ? parseInt(limit as string, 10) : 50,
        offset: offset ? parseInt(offset as string, 10) : 0
      };

      // Validate limit and offset
      if (options.limit < 1 || options.limit > 100) {
        res.status(400).json({ 
          error: 'Limit must be between 1 and 100' 
        });
        return;
      }

      if (options.offset < 0) {
        res.status(400).json({ 
          error: 'Offset must be non-negative' 
        });
        return;
      }

      const result = await this.newsCacheService.getCachedArticles(options);

      res.json({
        success: true,
        data: {
          articles: result.articles,
          pagination: {
            total: result.total,
            limit: options.limit,
            offset: options.offset,
            hasMore: options.offset + options.limit < result.total
          }
        }
      });
    } catch (error) {
      console.error('Error fetching cached news:', error);
      res.status(500).json({ 
        error: 'Failed to fetch cached news',
        success: false 
      });
    }
  }

  /**
   * Get news cache statistics
   * GET /api/news/cache/stats
   */
  public async getCacheStats(_req: Request, res: Response): Promise<void> {
    try {
      const stats = await this.newsCacheService.getCacheStats();

      res.json({
        success: true,
        data: stats
      });
    } catch (error) {
      console.error('Error fetching cache stats:', error);
      res.status(500).json({ 
        error: 'Failed to fetch cache statistics',
        success: false 
      });
    }
  }

  /**
   * Get news cache update status
   * GET /api/news/cache/status
   */
  public async getUpdateStatus(_req: Request, res: Response): Promise<void> {
    try {
      const stats = await this.newsCacheService.getCacheStats();
      const now = new Date();
      
      // Calculate next update time (every 7 minutes)
      const lastUpdate = stats.newestArticle ? new Date(stats.newestArticle) : now;
      const nextUpdate = new Date(lastUpdate.getTime() + (7 * 60 * 1000)); // 7 minutes from last update
      
      // If next update is in the past, it means we're due for an update
      const actualNextUpdate = nextUpdate < now ? now : nextUpdate;
      
      res.json({
        success: true,
        data: {
          lastUpdated: lastUpdate,
          nextUpdate: actualNextUpdate,
          totalArticles: stats.totalArticles,
          updateIntervalMinutes: 7,
          isOverdue: nextUpdate < now
        }
      });
    } catch (error) {
      console.error('Error getting update status:', error);
      res.status(500).json({ 
        error: 'Failed to get update status',
        success: false 
      });
    }
  }

  /**
   * Manually trigger news cache update (admin endpoint)
   * POST /api/news/cache/update
   */
  public async updateCache(_req: Request, res: Response): Promise<void> {
    try {
      // Start the update process asynchronously
      this.newsCacheService.updateNewsCache().catch(error => {
        console.error('Background news cache update failed:', error);
      });

      res.json({
        success: true,
        message: 'News cache update started'
      });
    } catch (error) {
      console.error('Error starting cache update:', error);
      res.status(500).json({ 
        error: 'Failed to start cache update',
        success: false 
      });
    }
  }

  /**
   * Clear news cache (admin endpoint - use with caution)
   * DELETE /api/news/cache
   */
  public async clearCache(_req: Request, res: Response): Promise<void> {
    try {
      await this.newsCacheService.clearCache();

      res.json({
        success: true,
        message: 'News cache cleared successfully'
      });
    } catch (error) {
      console.error('Error clearing cache:', error);
      res.status(500).json({ 
        error: 'Failed to clear cache',
        success: false 
      });
    }
  }

  /**
   * Get latest news (convenience endpoint)
   * GET /api/news/latest?limit=10
   */
  public async getLatestNews(req: Request, res: Response): Promise<void> {
    try {
      const { limit } = req.query;
      
      const options = {
        limit: limit ? parseInt(limit as string, 10) : 20,
        offset: 0
      };

      // Validate limit
      if (options.limit < 1 || options.limit > 50) {
        res.status(400).json({ 
          error: 'Limit must be between 1 and 50' 
        });
        return;
      }

      const result = await this.newsCacheService.getCachedArticles(options);

      res.json({
        success: true,
        data: result.articles
      });
    } catch (error) {
      console.error('Error fetching latest news:', error);
      res.status(500).json({ 
        error: 'Failed to fetch latest news',
        success: false 
      });
    }
  }

  /**
   * Get news by category
   * GET /api/news/category/:category?limit=20
   */
  public async getNewsByCategory(req: Request, res: Response): Promise<void> {
    try {
      const { category } = req.params;
      const { limit, offset } = req.query;

      if (!category) {
        res.status(400).json({ 
          error: 'Category is required' 
        });
        return;
      }

      const options = {
        category,
        limit: limit ? parseInt(limit as string, 10) : 20,
        offset: offset ? parseInt(offset as string, 10) : 0
      };

      // Validate parameters
      if (options.limit < 1 || options.limit > 100) {
        res.status(400).json({ 
          error: 'Limit must be between 1 and 100' 
        });
        return;
      }

      if (options.offset < 0) {
        res.status(400).json({ 
          error: 'Offset must be non-negative' 
        });
        return;
      }

      const result = await this.newsCacheService.getCachedArticles(options);

      res.json({
        success: true,
        data: {
          category,
          articles: result.articles,
          pagination: {
            total: result.total,
            limit: options.limit,
            offset: options.offset,
            hasMore: options.offset + options.limit < result.total
          }
        }
      });
    } catch (error) {
      console.error('Error fetching news by category:', error);
      res.status(500).json({ 
        error: 'Failed to fetch news by category',
        success: false 
      });
    }
  }
}
