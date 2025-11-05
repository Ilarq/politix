import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!
);

export async function POST(request: NextRequest) {
  try {
    
    // Get all discussions that have "Anonymous User" as author and have an article_id
    const { data: discussions, error } = await supabase
      .from('user_discussions')
      .select('*')
      .eq('author', 'Anonymous User')
      .not('article_id', 'is', null);

    if (error) {
      return NextResponse.json({ error: 'Failed to fetch discussions' }, { status: 500 });
    }


    if (!discussions || discussions.length === 0) {
      return NextResponse.json({ 
        success: true, 
        message: 'No discussions found with Anonymous User',
        updated: 0 
      });
    }

    // For each discussion, try to get the article source from the news API
    let updatedCount = 0;
    const updatePromises = discussions.map(async (discussion) => {
      try {
        // Try to get the article source from the news cache API
        const newsResponse = await fetch(`${process.env.NEXT_PUBLIC_APP_URL || 'https://debatepolitix.com'}/api/news-cache/cached`);
        
        if (newsResponse.ok) {
          const newsData = await newsResponse.json();
          const articles = newsData.data?.articles || newsData.articles || [];
          
          // Find the article that matches this discussion's article_id
          const matchingArticle = articles.find((article: any) => article.id === discussion.article_id);
          
          if (matchingArticle && matchingArticle.source) {
            // Update the discussion with the proper source
            const { error: updateError } = await supabase
              .from('user_discussions')
              .update({ author: matchingArticle.source })
              .eq('id', discussion.id);

            if (updateError) {
            } else {
              updatedCount++;
            }
          } else {
            // If we can't find the exact article, use a generic source name for article discussions
            const { error: updateError } = await supabase
              .from('user_discussions')
              .update({ author: 'News Source' })
              .eq('id', discussion.id);

            if (updateError) {
            } else {
              updatedCount++;
            }
          }
        }
      } catch (error) {
      }
    });

    await Promise.all(updatePromises);

    return NextResponse.json({ 
      success: true, 
      message: `Updated ${updatedCount} discussions`,
      updated: updatedCount,
      total: discussions.length
    });

  } catch (error) {
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
