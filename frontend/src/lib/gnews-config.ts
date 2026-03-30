/**
 * GNews v4 top-headlines only allows:
 * general | world | nation | business | technology | entertainment | sports | science | health
 * Using `category=politics` is invalid and yields empty/error responses.
 */
export function buildGnewsTopHeadlinesUrl(apiKey: string): string {
  const from = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString();
  const params = new URLSearchParams({
    category: 'nation',
    lang: 'en',
    country: 'us',
    max: '100',
    from,
    q: 'politics',
    apikey: apiKey,
  });
  return `https://gnews.io/api/v4/top-headlines?${params.toString()}`;
}
