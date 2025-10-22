import { NextResponse } from 'next/server';
import { supabase } from '@/lib/supabase';

export async function POST(request: Request) {
  try {
    if (!supabase) {
      return NextResponse.json({
        success: false,
        error: 'Database not configured'
      }, { status: 500 });
    }

    const body = await request.json();
    const {
      article_id,
      user_id,
      interaction_type,
      interaction_data = {}
    } = body;

    if (!article_id || !user_id || !interaction_type) {
      return NextResponse.json({
        success: false,
        error: 'article_id, user_id, and interaction_type are required'
      }, { status: 400 });
    }

    const validTypes = ['vote', 'comment', 'view', 'share'];
    if (!validTypes.includes(interaction_type)) {
      return NextResponse.json({
        success: false,
        error: `interaction_type must be one of: ${validTypes.join(', ')}`
      }, { status: 400 });
    }

    console.log(`Recording interaction: ${user_id} ${interaction_type} on ${article_id}`);

    // Insert the interaction (trigger will automatically update counts)
    const { data, error } = await supabase
      .from('article_interactions')
      .insert({
        article_id: article_id,
        user_id: user_id,
        interaction_type: interaction_type,
        interaction_data: interaction_data
      })
      .select();

    if (error) {
      console.error('Error recording interaction:', error);
      return NextResponse.json({
        success: false,
        error: 'Failed to record interaction',
        details: error.message
      }, { status: 500 });
    }

    console.log(`Interaction recorded successfully: ${data[0].id}`);

    return NextResponse.json({
      success: true,
      message: 'Interaction recorded successfully',
      interaction_id: data[0].id,
      article_id: article_id,
      user_id: user_id,
      interaction_type: interaction_type
    });

  } catch (error) {
    console.error('Error in record-interaction API:', error);
    return NextResponse.json({
      success: false,
      error: 'Failed to record interaction',
      details: error instanceof Error ? error.message : 'Unknown error'
    }, { status: 500 });
  }
}

export async function GET(request: Request) {
  try {
    if (!supabase) {
      return NextResponse.json({
        success: false,
        error: 'Database not configured'
      }, { status: 500 });
    }

    const { searchParams } = new URL(request.url);
    const userId = searchParams.get('user_id');
    const articleId = searchParams.get('article_id');
    const interactionType = searchParams.get('interaction_type');
    const limit = parseInt(searchParams.get('limit') || '50');
    const offset = parseInt(searchParams.get('offset') || '0');

    if (!userId && !articleId) {
      return NextResponse.json({
        success: false,
        error: 'Either user_id or article_id is required'
      }, { status: 400 });
    }

    let query = supabase
      .from('article_interactions')
      .select(`
        *,
        permanent_articles (
          article_id,
          title,
          source_name,
          published_at,
          category
        )
      `)
      .order('created_at', { ascending: false })
      .range(offset, offset + limit - 1);

    if (userId) {
      query = query.eq('user_id', userId);
    }

    if (articleId) {
      query = query.eq('article_id', articleId);
    }

    if (interactionType) {
      query = query.eq('interaction_type', interactionType);
    }

    const { data, error } = await query;

    if (error) {
      console.error('Error fetching interactions:', error);
      return NextResponse.json({
        success: false,
        error: 'Failed to fetch interactions',
        details: error.message
      }, { status: 500 });
    }

    return NextResponse.json({
      success: true,
      interactions: data,
      total: data.length,
      userId: userId,
      articleId: articleId,
      interactionType: interactionType
    });

  } catch (error) {
    console.error('Error in record-interaction GET API:', error);
    return NextResponse.json({
      success: false,
      error: 'Failed to fetch interactions',
      details: error instanceof Error ? error.message : 'Unknown error'
    }, { status: 500 });
  }
}
