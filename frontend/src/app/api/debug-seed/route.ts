import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import crypto from 'crypto';

export const dynamic = 'force-dynamic';

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const supabaseKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;
const supabase = createClient(supabaseUrl, supabaseKey);

function articleIdToUUID(articleId: string): string {
  const hash = crypto.createHash('md5').update(articleId).digest('hex');
  return `${hash.substring(0, 8)}-${hash.substring(8, 12)}-${hash.substring(12, 16)}-${hash.substring(16, 20)}-${hash.substring(20, 32)}`;
}

export async function GET(request: NextRequest) {
  try {
    // Get one article
    const baseUrl = process.env.NEXT_PUBLIC_SITE_URL || 'https://www.debatepolitix.com';
    const newsResponse = await fetch(`${baseUrl}/api/news-cache/cached`, { cache: 'no-store' });
    const newsData = await newsResponse.json();
    
    if (!newsData.success || !newsData.data?.articles || newsData.data.articles.length === 0) {
      return NextResponse.json({ error: 'No articles found' });
    }

    const article = newsData.data.articles[0];
    const articleUUID = articleIdToUUID(article.id);
    
    // Step 1: Upsert article (articles table: id, title, content, source, url, published_at)
    const { error: upsertError } = await supabase
      .from('articles')
      .upsert({
        id: articleUUID,
        title: article.title || 'Test Article',
        content: article.description || article.content || '',
        source: typeof article.source === 'string' ? article.source : article.source?.name || 'Unknown',
        url: article.url || '',
        published_at: article.publishedAt ? new Date(article.publishedAt).toISOString() : new Date().toISOString()
      }, { onConflict: 'id' });

    // Step 2: Try to insert one comment
    const testComment = {
      id: crypto.randomUUID(),
      article_id: articleUUID,
      content: 'Debug test comment',
      author: 'debug_user|none',
      upvotes: 0,
      downvotes: 0,
      created_at: new Date().toISOString()
    };

    const { data: inserted, error: insertError } = await supabase
      .from('comments')
      .insert(testComment)
      .select();

    // Step 3: Check if comment exists
    const { data: foundComments } = await supabase
      .from('comments')
      .select('*')
      .eq('article_id', articleUUID);

    return NextResponse.json({
      success: true,
      steps: {
        articleUpsert: upsertError ? { error: upsertError.message } : { success: true },
        commentInsert: insertError ? { error: insertError.message, code: insertError.code } : { success: true, inserted },
        commentCheck: { found: foundComments?.length || 0, comments: foundComments }
      },
      articleId: article.id,
      articleUUID: articleUUID
    });
  } catch (error) {
    return NextResponse.json({
      success: false,
      error: error instanceof Error ? error.message : String(error)
    }, { status: 500 });
  }
}

