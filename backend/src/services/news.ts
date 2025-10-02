import axios from 'axios';
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

interface NewsArticle {
  title: string;
  description: string;
  url: string;
  source: string;
  publishedAt: string;
}

interface NewsApiResponse {
  articles: Array<{
    title: string;
    description: string;
    url: string;
    source: {
      name: string;
    };
    publishedAt: string;
  }>;
}

export class NewsService {
  private apiKey: string;
  private baseUrl: string;

  constructor() {
    this.apiKey = process.env.NEWS_API_KEY || '';
    this.baseUrl = 'https://newsapi.org/v2';
  }

  async fetchPoliticalNews(): Promise<NewsArticle[]> {
    try {
      const response = await axios.get<NewsApiResponse>(`${this.baseUrl}/everything`, {
        params: {
          q: 'president OR politics OR government',
          language: 'en',
          sortBy: 'publishedAt',
          apiKey: this.apiKey,
        },
      });

      return response.data.articles.map((article) => ({
        title: article.title,
        description: article.description,
        url: article.url,
        source: article.source.name,
        publishedAt: article.publishedAt,
      }));
    } catch (error) {
      console.error('Error fetching news:', error);
      throw new Error('Failed to fetch news');
    }
  }

  async saveNewsToDatabase(articles: NewsArticle[]): Promise<void> {
    try {
      for (const article of articles) {
        await prisma.post.create({
          data: {
            title: article.title,
            content: article.description,
            type: 'NEWS',
            newsSource: article.source,
            newsUrl: article.url,
          },
        });
      }
    } catch (error) {
      console.error('Error saving news to database:', error);
      throw new Error('Failed to save news to database');
    }
  }

  async updateNewsFeed(): Promise<void> {
    try {
      const articles = await this.fetchPoliticalNews();
      await this.saveNewsToDatabase(articles);
    } catch (error) {
      console.error('Error updating news feed:', error);
      throw error;
    }
  }
} 