# News Caching System

A comprehensive news caching system for the Politix app that fetches, stores, and serves news articles from multiple sources.

## Features

✅ **Multiple News Sources**
- NewsAPI.org (political news)
- GNews API (political news)
- RSS feeds (CNN, BBC, Politico)

✅ **Smart Caching**
- Stores up to 400 articles maximum
- Automatic duplicate detection and removal
- Oldest articles automatically cleaned up

✅ **Scheduled Updates**
- Fetches new articles every 7 minutes
- Handles API failures gracefully
- Continues serving cached articles if sources fail

✅ **RESTful API**
- Paginated results
- Category filtering
- Comprehensive statistics

## API Endpoints

### Public Endpoints

#### Get Cached Articles
```
GET /api/news-cache/cached?category=politics&limit=20&offset=0
```

**Parameters:**
- `category` (optional): Filter by category (politics, general)
- `limit` (optional): Number of articles (1-100, default: 50)
- `offset` (optional): Pagination offset (default: 0)

**Response:**
```json
{
  "success": true,
  "data": {
    "articles": [
      {
        "title": "Article Title",
        "source": "CNN",
        "url": "https://...",
        "publishedAt": "2025-10-02T03:54:05.000Z",
        "description": "Article description...",
        "imageUrl": "https://...",
        "category": "politics"
      }
    ],
    "pagination": {
      "total": 96,
      "limit": 20,
      "offset": 0,
      "hasMore": true
    }
  }
}
```

#### Get Latest News
```
GET /api/news-cache/latest?limit=10
```

**Parameters:**
- `limit` (optional): Number of articles (1-50, default: 20)

#### Get News by Category
```
GET /api/news-cache/category/politics?limit=20&offset=0
```

### Admin Endpoints

#### Get Cache Statistics
```
GET /api/news-cache/cache/stats
```

**Response:**
```json
{
  "success": true,
  "data": {
    "totalArticles": 96,
    "categoryCounts": {
      "politics": 76,
      "general": 20
    },
    "oldestArticle": "2025-05-11T14:47:26.000Z",
    "newestArticle": "2025-10-02T03:54:05.000Z",
    "lastUpdate": "2025-10-02T04:19:53.231Z"
  }
}
```

#### Manually Update Cache
```
POST /api/news-cache/cache/update
```

#### Clear Cache (Use with caution)
```
DELETE /api/news-cache/cache
```

## Configuration

### Environment Variables

Required in `backend/.env`:
```env
NEWS_API_KEY=your_newsapi_key
GNEWS_API_KEY=your_gnews_key
```

### RSS Feeds

The system automatically fetches from these RSS feeds:
- CNN General: `https://rss.cnn.com/rss/edition.rss`
- BBC News: `https://feeds.bbci.co.uk/news/rss.xml`
- Politico: `https://www.politico.com/rss/politicopicks.xml`
- CNN Politics: `https://rss.cnn.com/rss/cnn_allpolitics.rss`

## Database Schema

The system uses a `NewsCache` table with the following structure:

```sql
CREATE TABLE news_cache (
  id          TEXT PRIMARY KEY,
  title       TEXT NOT NULL,
  source      TEXT NOT NULL,
  url         TEXT UNIQUE NOT NULL,
  publishedAt TIMESTAMP NOT NULL,
  description TEXT,
  imageUrl    TEXT,
  category    TEXT,
  createdAt   TIMESTAMP DEFAULT NOW(),
  updatedAt   TIMESTAMP DEFAULT NOW()
);

CREATE INDEX idx_news_cache_publishedAt ON news_cache(publishedAt);
CREATE INDEX idx_news_cache_category ON news_cache(category);
```

## Duplicate Detection

The system prevents duplicates using:
1. **Exact URL matching** - Same URL = duplicate
2. **Title similarity** - Jaccard similarity > 0.8 = duplicate
3. **Newest articles prioritized** - When duplicates found, keeps the most recent

## Error Handling

- **API Failures**: Logged but don't stop the update process
- **Network Issues**: Graceful degradation, serves cached articles
- **Database Errors**: Comprehensive error logging
- **Rate Limits**: Built-in timeout and retry logic

## Monitoring

Check cache health with:
```bash
curl http://localhost:3001/api/news-cache/cache/stats
```

Monitor logs for:
- `News cache update completed successfully`
- `Fetched X articles from [source]`
- `Cache update complete: X new articles, Y updated articles`
- `Cleaned up X old articles from cache`

## Frontend Integration

### Next.js API Route Example
```typescript
// frontend/src/app/api/news-cache/route.ts
export async function GET(req: NextRequest) {
  const backendUrl = process.env.NEXT_PUBLIC_API_URL;
  const response = await fetch(`${backendUrl}/api/news-cache/latest?limit=10`);
  const data = await response.json();
  return NextResponse.json(data);
}
```

### React Component Example
```typescript
const [articles, setArticles] = useState([]);

useEffect(() => {
  fetch('/api/news-cache?limit=10')
    .then(res => res.json())
    .then(data => setArticles(data.data.articles));
}, []);
```

## Performance

- **Cache Size**: Max 400 articles (~2MB storage)
- **Update Frequency**: Every 7 minutes
- **API Response Time**: < 100ms for cached articles
- **Duplicate Processing**: O(n²) similarity check, optimized for speed

## Scaling Considerations

For 1,000+ users:
- ✅ All users read from cache (no direct API calls)
- ✅ Single scheduled update process
- ✅ Automatic cleanup prevents storage bloat
- ✅ Indexed database queries for fast retrieval
- ✅ Pagination support for large result sets

## Troubleshooting

### Cache Not Updating
1. Check API keys in `.env`
2. Verify network connectivity
3. Check backend logs for errors
4. Manually trigger update: `POST /api/news-cache/cache/update`

### No Articles Returned
1. Check cache stats: `GET /api/news-cache/cache/stats`
2. Verify database connection
3. Check for recent updates in logs

### Duplicate Articles
1. The system should prevent this automatically
2. If occurring, check the similarity algorithm
3. Consider clearing cache: `DELETE /api/news-cache/cache`

## Development

### Running Tests
```bash
# Test cache stats
curl http://localhost:3001/api/news-cache/cache/stats

# Test latest articles
curl http://localhost:3001/api/news-cache/latest?limit=5

# Test category filtering
curl http://localhost:3001/api/news-cache/category/politics?limit=5
```

### Adding New Sources
1. Add RSS feed to `rssFeeds` array in `NewsCacheService`
2. Or implement new API source in `fetchFrom[Source]` method
3. Update duplicate detection if needed

## Production Deployment

1. **Set proper API keys** in production environment
2. **Monitor cache size** - should stay under 400 articles
3. **Set up alerts** for failed updates
4. **Consider CDN** for image URLs if serving many users
5. **Database indexing** - ensure indexes on `publishedAt` and `category`

## License

This news caching system is part of the Politix application and follows the same licensing terms.
