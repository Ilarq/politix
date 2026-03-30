import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import voteRoutes from './routes/vote.routes';
import newsRoutes from './routes/news.routes';
import stocksRoutes from './routes/stocks';
import discussionsRoutes from './routes/discussions';
import debateRoutes from './routes/debate.routes';
import commentsRoutes from './routes/comments';
import userRoutes from './routes/user.routes';
import statsRoutes from './routes/stats.routes';
import searchRoutes from './routes/search';
import postsRoutes from './routes/posts';
import communityRoutes from './routes/community.routes';
import reportRoutes from './routes/report.routes';
import userDiscussionsRoutes from './routes/user-discussions';
import newsCacheRoutes from './routes/news-cache.routes';
import xpRoutes from './routes/xp.routes';
import xpInternalRoutes from './routes/xp-internal.routes';
import { RealtimeTracker } from './services/realtime-tracker';

const app = express();

app.set('trust proxy', 1);
app.use(helmet());
const corsOriginEnv = process.env.CORS_ORIGIN?.trim();
const corsOrigin =
  !corsOriginEnv || corsOriginEnv === '*'
    ? true
    : corsOriginEnv.split(',').map((o) => o.trim());
app.use(
  cors({
    origin: corsOrigin,
    credentials: true,
  })
);
app.use(express.json({ limit: '512kb' }));

// Add real-time tracking middleware (lazy init — avoid setInterval at module load on serverless)
app.use((req, _, next) => {
  const userId = req.headers['x-user-id'] as string;
  const username = req.headers['x-username'] as string;
  const sessionId = req.ip || req.connection.remoteAddress || 'unknown';

  if (userId && username) {
    RealtimeTracker.getInstance().trackUserActivity(userId, username, sessionId);
  }

  next();
});

// Routes
app.use('/api/vote', voteRoutes);
app.use('/api/news', newsRoutes);
app.use('/api/stocks', stocksRoutes);
app.use('/api/discussions', discussionsRoutes);
app.use('/api/debate', debateRoutes);
app.use('/api/comments', commentsRoutes);
app.use('/api/users', userRoutes);
app.use('/api/stats', statsRoutes);
app.use('/api/search', searchRoutes);
app.use('/api/posts', postsRoutes);
app.use('/api/community', communityRoutes);
app.use('/api/report', reportRoutes);
app.use('/api/user-discussions', userDiscussionsRoutes);
app.use('/api/news-cache', newsCacheRoutes);
app.use('/api/xp', xpRoutes);
app.use('/api/xp/internal', xpInternalRoutes);

export default app; 