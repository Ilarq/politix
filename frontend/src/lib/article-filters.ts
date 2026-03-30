/**
 * Placeholder rows upserted by `/api/comments/post/[postId]` so `comments.article_id`
 * can reference `articles.id`. They are not real news.
 */
export function isCommentThreadPlaceholderArticle(article: {
  title?: string | null;
  url?: string | null;
}): boolean {
  const title = (article.title ?? '').trim();
  if (title.startsWith('Discussion for ')) return true;
  const url = typeof article.url === 'string' ? article.url : '';
  if (url.startsWith('#')) return true;
  return false;
}

export function filterFeedArticles<T extends { title?: string | null; url?: string | null }>(
  articles: T[] | undefined | null
): T[] {
  if (!articles?.length) return [];
  return articles.filter((a) => !isCommentThreadPlaceholderArticle(a));
}
