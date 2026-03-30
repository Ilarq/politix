import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
);

export async function GET(request: NextRequest) {
  try {
    const searchParams = request.nextUrl.searchParams;
    let articleId = searchParams.get('articleId');
    
    if (!articleId) {
      return NextResponse.json({ error: 'Article ID is required' }, { status: 400 });
    }

    // Try multiple search strategies
    // 1. Exact match with original articleId on article_id (try this first)
    let { data: discussion, error } = await supabase
      .from('user_discussions')
      .select('id, title, article_id, articleId, is_private')
      .eq('article_id', articleId)
      .eq('type', 'user')
      .maybeSingle(); // Use maybeSingle instead of single to avoid errors when not found

    if (error) {
      console.error('Error in first query:', error);
      // Continue to try other strategies
    } else if (discussion) {
      return NextResponse.json({ discussion });
    }

    // 2. Try with articleId field (in case it's stored differently)
    const { data: discussionAlt, error: errorAlt } = await supabase
      .from('user_discussions')
      .select('id, title, article_id, articleId, is_private')
      .eq('articleId', articleId)
      .eq('type', 'user')
      .maybeSingle();

    if (!errorAlt && discussionAlt) {
      return NextResponse.json({ discussion: discussionAlt });
    }

    // 3. Clean the article ID (remove special characters, take first part if separator exists)
    // But preserve colons as they might be part of the ID format
    const cleanedArticleId = String(articleId)
      .split(/[▸|•\s]+/)[0] // Split on special separators but keep colons and hyphens
      .trim();

    // Try with cleaned ID if different from original
    if (cleanedArticleId !== articleId) {
      const { data: discussionCleaned, error: errorCleaned } = await supabase
        .from('user_discussions')
        .select('id, title, article_id, articleId, is_private')
        .eq('article_id', cleanedArticleId)
        .eq('type', 'user')
        .maybeSingle();

      if (!errorCleaned && discussionCleaned) {
        return NextResponse.json({ discussion: discussionCleaned });
      }
    }

    // 4. Try partial match (in case article_id contains the articleId as part of a longer string)
    const { data: allDiscussions, error: allError } = await supabase
      .from('user_discussions')
      .select('id, title, article_id, articleId, is_private')
      .eq('type', 'user');

    if (!allError && allDiscussions && allDiscussions.length > 0) {
      // Find discussion where article_id contains the articleId or vice versa
      const matchingDiscussion = allDiscussions.find(d => {
        const articleIdField = d.article_id || d.articleId || '';
        const articleIdStr = String(articleId);
        const fieldStr = String(articleIdField);
        
        // Try exact match first
        if (fieldStr === articleIdStr || fieldStr === cleanedArticleId) {
          return true;
        }
        
        // Try if one contains the other (handle cases like "id:1" vs "id")
        if (fieldStr.includes(articleIdStr) || articleIdStr.includes(fieldStr)) {
          return true;
        }
        
        // Try if cleaned versions match
        const cleanedField = fieldStr.split(/[▸|•\s]+/)[0].trim();
        if (cleanedField === cleanedArticleId || cleanedArticleId.includes(cleanedField) || cleanedField.includes(cleanedArticleId)) {
          return true;
        }
        
        return false;
      });

      if (matchingDiscussion) {
        return NextResponse.json({ discussion: matchingDiscussion });
      }
    }

    // No discussion found
    return NextResponse.json({ discussion: null });
  } catch (error) {
    console.error('Error in find-by-article:', error);
    return NextResponse.json({ 
      error: 'Internal server error', 
      details: error instanceof Error ? error.message : String(error)
    }, { status: 500 });
  }
}

