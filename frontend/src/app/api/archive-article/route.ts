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
      title,
      description,
      content,
      url,
      source_name,
      source_url,
      published_at,
      image_url,
      category = 'politics',
      tags = []
    } = body;

    if (!article_id || !title) {
      return NextResponse.json({
        success: false,
        error: 'article_id and title are required'
      }, { status: 400 });
    }

    console.log(`Archiving article permanently: ${article_id} - ${title}`);

    // Use the archive function to store the article with automatic keyword extraction
    const { data, error } = await supabase.rpc('archive_article_with_keywords', {
      p_article_id: article_id,
      p_title: title,
      p_description: description,
      p_content: content,
      p_url: url,
      p_source_name: source_name,
      p_source_url: source_url,
      p_published_at: published_at,
      p_image_url: image_url,
      p_category: category,
      p_tags: tags
    });

    if (error) {
      console.error('Error archiving article:', error);
      return NextResponse.json({
        success: false,
        error: 'Failed to archive article',
        details: error.message
      }, { status: 500 });
    }

    console.log(`Article archived successfully: ${data}`);

    return NextResponse.json({
      success: true,
      message: 'Article archived permanently',
      article_uuid: data,
      article_id: article_id,
      title: title
    });

  } catch (error) {
    console.error('Error in archive-article API:', error);
    return NextResponse.json({
      success: false,
      error: 'Failed to archive article',
      details: error instanceof Error ? error.message : 'Unknown error'
    }, { status: 500 });
  }
}
