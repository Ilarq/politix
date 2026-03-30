import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import crypto from 'crypto';

export const dynamic = 'force-dynamic';

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const supabaseKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;
const supabase = createClient(supabaseUrl, supabaseKey);

// Convert article ID to UUID format
function articleIdToUUID(articleId: string): string {
  const hash = crypto.createHash('md5').update(articleId).digest('hex');
  return `${hash.substring(0, 8)}-${hash.substring(8, 12)}-${hash.substring(12, 16)}-${hash.substring(16, 20)}-${hash.substring(20, 32)}`;
}

export async function POST(request: NextRequest) {
  try {
    // Get a test article ID from the news API
    const baseUrl = process.env.NEXT_PUBLIC_SITE_URL || 'https://www.debatepolitix.com';
    const newsResponse = await fetch(`${baseUrl}/api/news-cache/cached`, {
      cache: 'no-store'
    });
    const newsData = await newsResponse.json();
    
    if (!newsData.success || !newsData.data?.articles || newsData.data.articles.length === 0) {
      return NextResponse.json({ error: 'No articles found' }, { status: 500 });
    }

    const testArticle = newsData.data.articles[0];
    const articleUUID = articleIdToUUID(testArticle.id);
    
    const testComment = {
      id: crypto.randomUUID(),
      article_id: articleUUID,
      content: 'TEST COMMENT - This is a test to verify database insertion works',
      author: 'test_user|none',
      upvotes: 0,
      downvotes: 0,
      created_at: new Date().toISOString()
    };


    const { data: inserted, error } = await supabase
      .from('comments')
      .insert(testComment)
      .select();

    if (error) {
      return NextResponse.json({ 
        success: false, 
        error: 'Failed to insert comment',
        details: error.message,
        code: error.code,
        hint: error.hint
      }, { status: 500 });
    }

    return NextResponse.json({ 
      success: true, 
      message: 'Test comment inserted successfully',
      comment: inserted,
      articleId: testArticle.id,
      articleUUID: articleUUID
    });
  } catch (error) {
    return NextResponse.json({ 
      success: false, 
      error: 'Internal error',
      details: error instanceof Error ? error.message : String(error)
    }, { status: 500 });
  }
}






