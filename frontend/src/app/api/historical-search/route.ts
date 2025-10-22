import { NextResponse } from 'next/server';
import { supabase } from '@/lib/supabase';

export async function GET(request: Request) {
  try {
    if (!supabase) {
      return NextResponse.json({
        success: false,
        error: 'Database not configured'
      }, { status: 500 });
    }

    const { searchParams } = new URL(request.url);
    const query = searchParams.get('q');
    const userId = searchParams.get('user_id');
    const category = searchParams.get('category');
    const startDate = searchParams.get('start_date');
    const endDate = searchParams.get('end_date');
    const limit = parseInt(searchParams.get('limit') || '50');
    const offset = parseInt(searchParams.get('offset') || '0');

    if (!query || query.trim().length === 0) {
      return NextResponse.json({
        success: true,
        results: [],
        message: 'No search query provided'
      });
    }

    console.log(`Searching historical articles for: "${query}"`);

    // Use the historical search function
    const { data, error } = await supabase.rpc('search_historical_articles', {
      p_query: query.trim(),
      p_user_id: userId || null,
      p_category: category || null,
      p_start_date: startDate || null,
      p_end_date: endDate || null,
      p_limit: limit,
      p_offset: offset
    });

    if (error) {
      console.error('Error searching historical articles:', error);
      return NextResponse.json({
        success: false,
        error: 'Failed to search historical articles',
        details: error.message
      }, { status: 500 });
    }

    // Process the results
    const processedResults = data.map((article: any) => ({
      id: article.article_id,
      title: article.title,
      description: article.description,
      url: article.url,
      source: {
        name: article.source_name
      },
      publishedAt: article.published_at,
      imageUrl: article.image_url,
      category: article.category,
      interactionCount: article.interaction_count,
      lastInteractionAt: article.last_interaction_at,
      userInteracted: article.user_interacted,
      userInteractionTypes: article.user_interaction_types,
      upvotes: 0, // These would need to be calculated separately
      downvotes: 0,
      totalVotes: 0,
      comments: 0,
      userVote: null,
      lastUpdated: new Date().toISOString(),
      votePercentage: 0
    }));

    console.log(`Found ${processedResults.length} historical articles for "${query}"`);

    return NextResponse.json({
      success: true,
      results: processedResults,
      query: query,
      totalResults: processedResults.length,
      source: 'Permanent Article Archive',
      cached: true,
      historical: true,
      userInteractedCount: processedResults.filter((r: any) => r.userInteracted).length
    });

  } catch (error) {
    console.error('Error in historical-search API:', error);
    return NextResponse.json({
      success: false,
      error: 'Failed to search historical articles',
      details: error instanceof Error ? error.message : 'Unknown error'
    }, { status: 500 });
  }
}
