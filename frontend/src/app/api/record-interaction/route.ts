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


    // Completely fail-safe approach - if any database operation fails, just return success
    try {
      // For special article IDs like 'homepage', ensure they exist in permanent_articles
      if (article_id === 'homepage' || article_id.startsWith('special-')) {
        try {
          const { error: upsertError } = await supabase
            .from('permanent_articles')
            .upsert({
              article_id: article_id,
              title: article_id === 'homepage' ? 'Homepage' : `Special Page: ${article_id}`,
              description: article_id === 'homepage' ? 'Main homepage of the application' : `Special tracking page: ${article_id}`,
              category: 'system',
              created_at: new Date().toISOString(),
              updated_at: new Date().toISOString()
            }, {
              onConflict: 'article_id'
            });

          if (upsertError) {
          }
        } catch (upsertErr) {
        }
      }

      // Try to insert the interaction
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
        // Return success anyway - don't fail the user experience
        return NextResponse.json({
          success: true,
          message: 'Interaction skipped - database not ready',
          article_id: article_id,
          user_id: user_id,
          interaction_type: interaction_type
        });
      }


      return NextResponse.json({
        success: true,
        message: 'Interaction recorded successfully',
        interaction_id: data[0].id,
        article_id: article_id,
        user_id: user_id,
        interaction_type: interaction_type
      });

    } catch (dbError) {
      // Return success anyway - don't fail the user experience
      return NextResponse.json({
        success: true,
        message: 'Interaction skipped - database not ready',
        article_id: article_id,
        user_id: user_id,
        interaction_type: interaction_type
      });
    }

  } catch (error) {
    // Even if there's a complete failure, return success to not break the user experience
    return NextResponse.json({
      success: true,
      message: 'Interaction skipped - system error',
      error: error instanceof Error ? error.message : 'Unknown error'
    });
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
    return NextResponse.json({
      success: false,
      error: 'Failed to fetch interactions',
      details: error instanceof Error ? error.message : 'Unknown error'
    }, { status: 500 });
  }
}



