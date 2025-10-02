import { Router, Request, Response } from 'express';
import { CommunityController } from '../controllers/community.controller';
import { SchedulerService } from '../services/scheduler';

const router = Router();
const communityController = new CommunityController();

// Get live community metrics
router.get('/live-metrics', async (req: Request, res: Response) => {
  await communityController.getLiveMetrics(req, res);
});

// Get community stats
router.get('/stats', async (req: Request, res: Response) => {
  await communityController.getCommunityStats(req, res);
});

// Get scheduler status
router.get('/scheduler-status', async (_req: Request, res: Response) => {
  try {
    const scheduler = SchedulerService.getInstance();
    const status = scheduler.getStatus();
    res.json(status);
  } catch (error) {
    console.error('Error getting scheduler status:', error);
    res.status(500).json({ error: 'Failed to get scheduler status' });
  }
});

// Test endpoint to simulate user activity (for testing)
router.post('/simulate-activity', async (_req: Request, res: Response) => {
  try {
    const { RealtimeTracker } = await import('../services/realtime-tracker');
    const tracker = RealtimeTracker.getInstance();
    
    // Simulate some users
    const testUsers = [
      { userId: 'test_user_1', username: 'TestUser1' },
      { userId: 'test_user_2', username: 'TestUser2' },
      { userId: 'test_user_3', username: 'TestUser3' },
      { userId: 'test_user_4', username: 'TestUser4' },
      { userId: 'test_user_5', username: 'TestUser5' }
    ];

    // Simulate some discussions
    const testDiscussions = [
      { postId: 'test_post_1', title: 'Test Discussion 1' },
      { postId: 'test_post_2', title: 'Test Discussion 2' },
      { postId: 'test_post_3', title: 'Test Discussion 3' }
    ];

    // Add users
    testUsers.forEach(user => {
      tracker.trackUserActivity(user.userId, user.username, `session_${user.userId}`);
    });

    // Add discussions
    testDiscussions.forEach(discussion => {
      tracker.trackDiscussionActivity(discussion.postId, discussion.title, Math.floor(Math.random() * 10) + 1);
    });

    res.json({ 
      message: 'Simulated activity added',
      users: testUsers.length,
      discussions: testDiscussions.length
    });
  } catch (error) {
    console.error('Error simulating activity:', error);
    res.status(500).json({ error: 'Failed to simulate activity' });
  }
});

export default router;
