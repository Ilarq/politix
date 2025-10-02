import * as express from 'express';
import { PrismaClient } from '@prisma/client';

const router = express.Router();
const prisma = new PrismaClient();

// Search articles by keywords
router.get('/', async (req, res) => {
  try {
    const { q } = req.query;
    
    if (!q || typeof q !== 'string') {
      return res.status(400).json({ error: 'Query parameter is required' });
    }

    const searchQuery = q.trim();
    if (searchQuery.length < 2) {
      return res.status(400).json({ error: 'Query must be at least 2 characters long' });
    }

    console.log('Searching for:', searchQuery);

    // First, let's try a simple search without includes to debug
    const articles = await prisma.post.findMany({
      where: {
        type: 'NEWS',
        OR: [
          {
            title: {
              contains: searchQuery,
              mode: 'insensitive'
            }
          },
          {
            content: {
              contains: searchQuery,
              mode: 'insensitive'
            }
          }
        ]
      },
      orderBy: {
        createdAt: 'desc'
      },
      take: 20 // Limit results for debugging
    });

    console.log('Found articles:', articles.length);

    // Process results to include comment counts and vote counts
    const results = await Promise.all(articles.map(async (article) => {
      // Get comment count
      const commentCount = await prisma.comment.count({
        where: { postId: article.id }
      });
      
      // Get vote counts
      const upvotes = await prisma.vote.count({
        where: { postId: article.id, value: 1 }
      });
      const downvotes = await prisma.vote.count({
        where: { postId: article.id, value: -1 }
      });

      return {
        id: article.id,
        title: article.title,
        content: article.content,
        source: article.newsSource || 'Unknown',
        url: article.newsUrl || '#',
        publishedAt: article.createdAt.toISOString(),
        commentCount,
        upvotes,
        downvotes
      };
    }));

    console.log('Processed results:', results.length);
    return res.json({ results });
  } catch (error) {
    console.error('Search error:', error);
    return res.status(500).json({ error: 'Internal server error', details: error.message });
  }
});

export default router;
