import { NextResponse } from 'next/server';
import { supabase } from '@/lib/supabase';

// Political leaning classification for news sources
const SOURCE_LEANINGS: Record<string, 'left' | 'center' | 'right'> = {
  // Left-leaning sources
  'CNN': 'left',
  'The New York Times': 'left',
  'The Washington Post': 'left',
  'NPR': 'left',
  'MSNBC': 'left',
  'The Guardian': 'left',
  'The Atlantic': 'left',
  'Politico': 'left',
  'Vox': 'left',
  'HuffPost': 'left',
  'The Cut': 'left',
  'Block Club Chicago': 'left',
  
  // Center/Neutral sources
  'Reuters': 'center',
  'Associated Press': 'center',
  'BBC': 'center',
  'PBS': 'center',
  'The Wall Street Journal': 'center',
  'USA Today': 'center',
  'Bloomberg': 'center',
  'CNBC': 'center',
  'The Times of India': 'center',
  'Motorsport.com': 'center',
  'Teslarati': 'center',
  
  // Right-leaning sources
  'Fox News': 'right',
  'The Daily Wire': 'right',
  'Breitbart': 'right',
  'The Federalist': 'right',
  'The Blaze': 'right',
  'Newsmax': 'right',
  'One America News': 'right',
  'The Daily Caller': 'right',
  
  // Entertainment/Neutral
  'TMZ': 'center',
  'E! Online': 'center',
};

export async function GET() {
  try {
    // Fetch articles directly from the news API instead of database
    const newsResponse = await fetch(`${process.env.NEXT_PUBLIC_APP_URL || 'https://politix-mnra4ekhg-daniels-projects-38bcbc88.vercel.app'}/api/news`);
    
    if (!newsResponse.ok) {
      console.error('Error fetching news:', newsResponse.status);
      return NextResponse.json({ 
        error: 'Failed to fetch news data' 
      }, { status: 500 });
    }

    const newsData = await newsResponse.json();
    const articles = newsData.articles || [];

    // Analyze sources
    const sourceCounts: Record<string, number> = {};
    const sourceLeanings: Record<string, 'left' | 'center' | 'right'> = {};

    articles?.forEach((article: any) => {
      // Extract source name from the article object
      const source = article.source?.name || article.newsSource || 'Unknown Source';
      if (source && source !== 'Unknown Source') {
        sourceCounts[source] = (sourceCounts[source] || 0) + 1;
        sourceLeanings[source] = SOURCE_LEANINGS[source] || 'center';
      }
    });

    // Categorize by political leaning
    const leaningCounts = {
      left: 0,
      center: 0,
      right: 0
    };

    const sourcesByLeaning = {
      left: [] as Array<{ name: string; count: number }>,
      center: [] as Array<{ name: string; count: number }>,
      right: [] as Array<{ name: string; count: number }>
    };

    Object.entries(sourceCounts).forEach(([source, count]) => {
      const leaning = sourceLeanings[source];
      leaningCounts[leaning]++;
      sourcesByLeaning[leaning].push({ name: source, count });
    });

    // Sort sources by count within each leaning
    Object.keys(sourcesByLeaning).forEach(leaning => {
      sourcesByLeaning[leaning as keyof typeof sourcesByLeaning].sort((a, b) => b.count - a.count);
    });

    // Calculate percentages
    const totalSources = Object.values(sourceCounts).reduce((sum, count) => sum + count, 0);
    const percentages = {
      left: totalSources > 0 ? Math.round((leaningCounts.left / totalSources) * 100) : 0,
      center: totalSources > 0 ? Math.round((leaningCounts.center / totalSources) * 100) : 0,
      right: totalSources > 0 ? Math.round((leaningCounts.right / totalSources) * 100) : 0
    };

    return NextResponse.json({
      success: true,
      data: {
        totalSources: Object.keys(sourceCounts).length,
        totalArticles: totalSources,
        leanings: {
          left: {
            count: leaningCounts.left,
            percentage: percentages.left,
            sources: sourcesByLeaning.left
          },
          center: {
            count: leaningCounts.center,
            percentage: percentages.center,
            sources: sourcesByLeaning.center
          },
          right: {
            count: leaningCounts.right,
            percentage: percentages.right,
            sources: sourcesByLeaning.right
          }
        },
        allSources: Object.entries(sourceCounts)
          .map(([name, count]) => ({
            name,
            count,
            leaning: sourceLeanings[name] || 'center'
          }))
          .sort((a, b) => b.count - a.count)
      }
    });

  } catch (error) {
    console.error('Error analyzing news sources:', error);
    return NextResponse.json({ 
      error: 'Failed to analyze news sources' 
    }, { status: 500 });
  }
}
