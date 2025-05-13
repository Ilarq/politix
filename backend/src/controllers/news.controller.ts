import { Request, Response } from 'express';
import axios from 'axios';

const NEWS_API_KEY = process.env.NEWS_API_KEY || process.env.VITE_NEWS_API_KEY;
const NEWS_API_URL = 'https://newsapi.org/v2/everything';

export const getPresidentialNews = async (req: Request, res: Response) => {
  try {
    const response = await axios.get(NEWS_API_URL, {
      params: {
        q: 'president decision OR executive order OR white house',
        language: 'en',
        sortBy: 'publishedAt',
        pageSize: 20,
        apiKey: NEWS_API_KEY,
        // Optionally, filter by US sources or domains
      },
    });
    res.json(response.data);
  } catch (error: any) {
    console.error('Error fetching news:', error.message);
    res.status(500).json({ error: 'Failed to fetch news' });
  }
}; 