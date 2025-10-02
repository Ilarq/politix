import axios from 'axios';
import { PrismaClient } from '@prisma/client';
import Parser from 'rss-parser';

const prisma = new PrismaClient();
const parser = new Parser();

interface NewsArticle {
  title: string;
  source: string;
  url: string;
  publishedAt: Date;
  description?: string;
  imageUrl?: string;
  category?: string;
}

interface NewsApiResponse {
  articles: Array<{
    title: string;
    description: string;
    url: string;
    urlToImage?: string;
    source: {
      name: string;
    };
    publishedAt: string;
  }>;
}

interface GNewsResponse {
  articles: Array<{
    title: string;
    description: string;
    url: string;
    image?: string;
    source: {
      name: string;
    };
    publishedAt: string;
  }>;
}

interface RSSItem {
  title?: string;
  link?: string;
  pubDate?: string;
  contentSnippet?: string;
  content?: string;
}

export class NewsCacheService {
  private static instance: NewsCacheService;
  private newsApiKey: string;
  private gNewsApiKey: string;
  private maxCacheSize: number = 400; // Keep 400 articles max
  private isUpdating: boolean = false;

  // RSS Feed URLs for supplemental news
  private rssFeeds = [
    { url: 'https://rss.cnn.com/rss/edition.rss', source: 'CNN', category: 'general' },
    { url: 'https://feeds.bbci.co.uk/news/rss.xml', source: 'BBC News', category: 'general' },
    { url: 'https://www.politico.com/rss/politicopicks.xml', source: 'Politico', category: 'politics' },
    { url: 'https://rss.cnn.com/rss/cnn_allpolitics.rss', source: 'CNN Politics', category: 'politics' }
  ];

  private constructor() {
    this.newsApiKey = process.env.NEWS_API_KEY || '';
    this.gNewsApiKey = process.env.GNEWS_API_KEY || '';
  }

  public static getInstance(): NewsCacheService {
    if (!NewsCacheService.instance) {
      NewsCacheService.instance = new NewsCacheService();
    }
    return NewsCacheService.instance;
  }

  /**
   * Main method to update the news cache from all sources
   */
  public async updateNewsCache(): Promise<void> {
    if (this.isUpdating) {
      console.log('News cache update already in progress, skipping...');
      return;
    }

    this.isUpdating = true;
    console.log('Starting news cache update...');

    try {
      const allArticles: NewsArticle[] = [];

      // Fetch from NewsAPI.org
      try {
        const newsApiArticles = await this.fetchFromNewsAPI();
        allArticles.push(...newsApiArticles);
        console.log(`Fetched ${newsApiArticles.length} articles from NewsAPI`);
      } catch (error) {
        console.error('Error fetching from NewsAPI:', error);
      }

      // Fetch from GNews
      try {
        const gNewsArticles = await this.fetchFromGNews();
        allArticles.push(...gNewsArticles);
        console.log(`Fetched ${gNewsArticles.length} articles from GNews`);
      } catch (error) {
        console.error('Error fetching from GNews:', error);
      }

      // Fetch from RSS feeds
      try {
        const rssArticles = await this.fetchFromRSSFeeds();
        allArticles.push(...rssArticles);
        console.log(`Fetched ${rssArticles.length} articles from RSS feeds`);
      } catch (error) {
        console.error('Error fetching from RSS feeds:', error);
      }

      if (allArticles.length === 0) {
        console.warn('No articles fetched from any source');
        return;
      }

      // Remove duplicates and save to cache
      const uniqueArticles = this.removeDuplicates(allArticles);
      console.log(`Processing ${uniqueArticles.length} unique articles`);

      await this.saveToCache(uniqueArticles);
      await this.cleanupOldArticles();

      console.log(`News cache updated successfully with ${uniqueArticles.length} articles`);
    } catch (error) {
      console.error('Error updating news cache:', error);
    } finally {
      this.isUpdating = false;
    }
  }

  /**
   * Fetch articles from NewsAPI.org
   */
  private async fetchFromNewsAPI(): Promise<NewsArticle[]> {
    if (!this.newsApiKey) {
      console.warn('NewsAPI key not configured');
      return [];
    }

    const response = await axios.get<NewsApiResponse>('https://newsapi.org/v2/everything', {
      params: {
        q: 'president OR politics OR government OR congress OR senate OR election OR policy',
        language: 'en',
        sortBy: 'publishedAt',
        pageSize: 50,
        apiKey: this.newsApiKey,
      },
      timeout: 10000,
    });

    return response.data.articles
      .filter(article => article.title && article.url && article.publishedAt)
      .map(article => ({
        title: article.title,
        source: article.source.name,
        url: article.url,
        publishedAt: new Date(article.publishedAt),
        description: article.description || undefined,
        imageUrl: article.urlToImage || undefined,
        category: 'politics'
      }));
  }

  /**
   * Fetch articles from GNews
   */
  private async fetchFromGNews(): Promise<NewsArticle[]> {
    if (!this.gNewsApiKey) {
      console.warn('GNews API key not configured');
      return [];
    }

    const response = await axios.get<GNewsResponse>('https://gnews.io/api/v4/search', {
      params: {
        q: 'politics OR government OR president OR congress OR election',
        lang: 'en',
        country: 'us',
        max: 50,
        apikey: this.gNewsApiKey,
      },
      timeout: 10000,
    });

    return response.data.articles
      .filter(article => article.title && article.url && article.publishedAt)
      .map(article => ({
        title: article.title,
        source: article.source.name,
        url: article.url,
        publishedAt: new Date(article.publishedAt),
        description: article.description || undefined,
        imageUrl: article.image || undefined,
        category: 'politics'
      }));
  }

  /**
   * Fetch articles from RSS feeds
   */
  private async fetchFromRSSFeeds(): Promise<NewsArticle[]> {
    const allRssArticles: NewsArticle[] = [];

    for (const feed of this.rssFeeds) {
      try {
        console.log(`Fetching RSS feed: ${feed.source}`);
        const feedData = await parser.parseURL(feed.url);
        
        const articles = feedData.items
          .filter((item: RSSItem) => item.title && item.link && item.pubDate)
          .slice(0, 20) // Limit to 20 articles per feed
          .map((item: RSSItem) => ({
            title: item.title!,
            source: feed.source,
            url: item.link!,
            publishedAt: new Date(item.pubDate!),
            description: item.contentSnippet || item.content || undefined,
            category: feed.category
          }));

        allRssArticles.push(...articles);
        console.log(`Fetched ${articles.length} articles from ${feed.source} RSS`);
      } catch (error) {
        console.error(`Error fetching RSS feed ${feed.source}:`, error);
      }
    }

    return allRssArticles;
  }

  /**
   * Remove duplicate articles based on title similarity and URL
   */
  private removeDuplicates(articles: NewsArticle[]): NewsArticle[] {
    const seen = new Set<string>();
    const uniqueArticles: NewsArticle[] = [];

    // Sort by publishedAt (newest first) to prioritize recent articles
    const sortedArticles = articles.sort((a, b) => b.publishedAt.getTime() - a.publishedAt.getTime());

    for (const article of sortedArticles) {
      // Create a normalized key for duplicate detection
      const normalizedTitle = article.title.toLowerCase().replace(/[^\w\s]/g, '').trim();
      const urlKey = article.url.toLowerCase();
      
      // Check for exact URL match
      if (seen.has(urlKey)) {
        continue;
      }

      // Check for similar titles (basic similarity check)
      let isDuplicate = false;
      for (const seenTitle of seen) {
        if (seenTitle.startsWith('title:') && 
            this.calculateSimilarity(normalizedTitle, seenTitle.substring(6)) > 0.8) {
          isDuplicate = true;
          break;
        }
      }

      if (!isDuplicate) {
        seen.add(urlKey);
        seen.add(`title:${normalizedTitle}`);
        uniqueArticles.push(article);
      }
    }

    return uniqueArticles;
  }

  /**
   * Calculate similarity between two strings (simple Jaccard similarity)
   */
  private calculateSimilarity(str1: string, str2: string): number {
    const words1 = new Set(str1.split(' '));
    const words2 = new Set(str2.split(' '));
    
    const intersection = new Set([...words1].filter(x => words2.has(x)));
    const union = new Set([...words1, ...words2]);
    
    return intersection.size / union.size;
  }

  /**
   * Save articles to the database cache
   */
  private async saveToCache(articles: NewsArticle[]): Promise<void> {
    let savedCount = 0;
    let updatedCount = 0;

    for (const article of articles) {
      try {
        // Try to upsert the article
        const result = await prisma.newsCache.upsert({
          where: { url: article.url },
          update: {
            title: article.title,
            source: article.source,
            publishedAt: article.publishedAt,
            description: article.description,
            imageUrl: article.imageUrl,
            category: article.category,
            updatedAt: new Date()
          },
          create: {
            title: article.title,
            source: article.source,
            url: article.url,
            publishedAt: article.publishedAt,
            description: article.description,
            imageUrl: article.imageUrl,
            category: article.category
          }
        });

        // Check if it was created or updated (this is a simple heuristic)
        const wasCreated = result.createdAt.getTime() === result.updatedAt.getTime();
        if (wasCreated) {
          savedCount++;
        } else {
          updatedCount++;
        }
      } catch (error) {
        console.error(`Error saving article "${article.title}":`, error);
      }
    }

    console.log(`Cache update complete: ${savedCount} new articles, ${updatedCount} updated articles`);
  }

  /**
   * Remove old articles to maintain cache size limit
   */
  private async cleanupOldArticles(): Promise<void> {
    try {
      // Count current articles
      const totalCount = await prisma.newsCache.count();
      
      if (totalCount > this.maxCacheSize) {
        const excessCount = totalCount - this.maxCacheSize;
        
        // Get the oldest articles to delete
        const oldestArticles = await prisma.newsCache.findMany({
          select: { id: true },
          orderBy: { publishedAt: 'asc' },
          take: excessCount
        });

        // Delete the oldest articles
        const deleteResult = await prisma.newsCache.deleteMany({
          where: {
            id: {
              in: oldestArticles.map(article => article.id)
            }
          }
        });

        console.log(`Cleaned up ${deleteResult.count} old articles from cache`);
      }
    } catch (error) {
      console.error('Error cleaning up old articles:', error);
    }
  }

  /**
   * Get cached articles with optional filtering
   */
  public async getCachedArticles(options: {
    category?: string;
    limit?: number;
    offset?: number;
  } = {}): Promise<{
    articles: NewsArticle[];
    total: number;
  }> {
    const { category, limit = 50, offset = 0 } = options;

    try {
      const where = category ? { category } : {};

      const [articles, total] = await Promise.all([
        prisma.newsCache.findMany({
          where,
          orderBy: { publishedAt: 'desc' },
          take: limit,
          skip: offset,
          select: {
            title: true,
            source: true,
            url: true,
            publishedAt: true,
            description: true,
            imageUrl: true,
            category: true
          }
        }),
        prisma.newsCache.count({ where })
      ]);

      return {
        articles: articles.map(article => ({
          ...article,
          publishedAt: article.publishedAt,
          description: article.description || undefined,
          imageUrl: article.imageUrl || undefined,
          category: article.category || undefined
        })),
        total
      };
    } catch (error) {
      console.error('Error fetching cached articles:', error);
      throw new Error('Failed to fetch cached articles');
    }
  }

  /**
   * Get cache statistics
   */
  public async getCacheStats(): Promise<{
    totalArticles: number;
    categoryCounts: Record<string, number>;
    oldestArticle: Date | null;
    newestArticle: Date | null;
    lastUpdate: Date | null;
  }> {
    try {
      const [
        totalArticles,
        categoryStats,
        oldestArticle,
        newestArticle,
        lastUpdate
      ] = await Promise.all([
        prisma.newsCache.count(),
        prisma.newsCache.groupBy({
          by: ['category'],
          _count: { category: true }
        }),
        prisma.newsCache.findFirst({
          orderBy: { publishedAt: 'asc' },
          select: { publishedAt: true }
        }),
        prisma.newsCache.findFirst({
          orderBy: { publishedAt: 'desc' },
          select: { publishedAt: true }
        }),
        prisma.newsCache.findFirst({
          orderBy: { updatedAt: 'desc' },
          select: { updatedAt: true }
        })
      ]);

      const categoryCounts: Record<string, number> = {};
      categoryStats.forEach(stat => {
        categoryCounts[stat.category || 'uncategorized'] = stat._count.category;
      });

      return {
        totalArticles,
        categoryCounts,
        oldestArticle: oldestArticle?.publishedAt || null,
        newestArticle: newestArticle?.publishedAt || null,
        lastUpdate: lastUpdate?.updatedAt || null
      };
    } catch (error) {
      console.error('Error fetching cache stats:', error);
      throw new Error('Failed to fetch cache statistics');
    }
  }

  /**
   * Force clear the entire cache (use with caution)
   */
  public async clearCache(): Promise<void> {
    try {
      const result = await prisma.newsCache.deleteMany({});
      console.log(`Cleared ${result.count} articles from cache`);
    } catch (error) {
      console.error('Error clearing cache:', error);
      throw new Error('Failed to clear cache');
    }
  }
}
