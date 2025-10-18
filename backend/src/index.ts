import { createServer } from 'http';
import dotenv from 'dotenv';
import app from './app';
import { DebateWebSocketService } from './services/debate-websocket';
import { SchedulerService } from './services/scheduler';
import { NewsCacheService } from './services/news-cache';

// Load environment variables
dotenv.config();

// Verify Clerk environment variables
if (!process.env.CLERK_SECRET_KEY) {
  console.error('Missing CLERK_SECRET_KEY environment variable');
  process.exit(1);
}


// Create HTTP server
const server = createServer(app);

// Initialize WebSocket service
const debateWebSocket = new DebateWebSocketService(server);

// Start the scheduler
const scheduler = SchedulerService.getInstance();
scheduler.start();

// Initialize news cache with initial data
const newsCache = NewsCacheService.getInstance();
newsCache.updateNewsCache().catch(error => {
  console.error('Failed to initialize news cache:', error);
});

// Start server
const PORT = process.env.PORT || 3001;
server.listen(PORT, () => {
});

export { debateWebSocket };
export default app; 