import express from 'express';
import cors from 'cors';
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
import { RealtimeTracker } from './services/realtime-tracker';

const app = express();

app.use(cors());
app.use(express.json());

// Initialize real-time tracker
const realtimeTracker = RealtimeTracker.getInstance();

// Add real-time tracking middleware
app.use((req, _, next) => {
  // Extract user info from headers (set by auth middleware)
  const userId = req.headers['x-user-id'] as string;
  const username = req.headers['x-username'] as string;
  const sessionId = req.ip || req.connection.remoteAddress || 'unknown';

  if (userId && username) {
    realtimeTracker.trackUserActivity(userId, username, sessionId);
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

export default app; 