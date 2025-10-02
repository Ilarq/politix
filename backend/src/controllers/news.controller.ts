import { Request, Response } from 'express';
import axios, { AxiosError } from 'axios';
import * as dotenv from 'dotenv';
import { PrismaClient } from '@prisma/client';

dotenv.config();

const prisma = new PrismaClient();
const NEWS_API_KEY = process.env.NEWS_API_KEY;
const NEWS_API_URL = 'https://newsapi.org/v2/everything';

const DECISION_KEYWORDS = [
  'executive order',
  'decision',
  'veto',
  'proclamation',
  'signs',
  'issues',
  'directs',
  'announces',
  'orders',
  'acts',
  'decree',
  'mandate',
  'directive',
  'proposes',
  'enacts',
  'approves',
  'rejects',
  'blocks',
  'authorizes',
  'implements',
  'rules',
  'overturns',
  'ratifies',
  'declares',
  'appoints',
  'removes',
  'pardons',
  'commutes',
  'suspends',
  'resigns',
  'impeaches',
  'confirms',
  'nominates',
  'withdraws',
  'signs into law',
  'vetoes',
  'enforces',
  'enforcement',
  'policy',
  'order',
  'executive action',
  'executive decision',
  'presidential action',
  'presidential decision',
  'white house',
  'administration',
  'president',
  'trump',
];

export const getPresidentialNews = async (_: Request, res: Response): Promise<void> => {
  try {
    const response = await axios.get(NEWS_API_URL, {
      params: {
        q: 'president OR trump',
        language: 'en',
        sortBy: 'publishedAt',
        pageSize: 20,
        apiKey: NEWS_API_KEY,
      },
    });

    // Filter for decision-related keywords only
    const filteredArticles = (response.data.articles || []).filter((article: any) => {
      const text = (article.title + ' ' + (article.description || '')).toLowerCase();
      return DECISION_KEYWORDS.some(keyword => text.includes(keyword));
    });

    // For each article, upsert a Post and attach the Post's id
    const articlesWithIds = await Promise.all(filteredArticles.map(async (article: any) => {
      const post = await prisma.post.upsert({
        where: { newsUrl: article.url },
        update: {},
        create: {
          title: article.title,
          content: article.description || '',
          type: 'NEWS',
          newsSource: article.source?.name || '',
          newsUrl: article.url,
        },
      });
      return { ...article, id: post.id };
    }));

    res.json({ ...response.data, articles: articlesWithIds });
  } catch (error) {
    if (error instanceof AxiosError) {
    console.error('Error fetching news:', error.message);
    res.status(500).json({ error: 'Failed to fetch news' });
    } else {
      console.error('Unexpected error:', error);
      res.status(500).json({ error: 'An unexpected error occurred' });
    }
  }
}; 