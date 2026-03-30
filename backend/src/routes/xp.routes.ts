import { Router, Request, Response } from 'express';
import { requireAuth } from '../middleware/auth';
import { awardXP, getUserXPInfo } from '../services/xp-service';
import { XP_VALUES } from '../services/xp-service';

const router = Router();

// Award XP to the authenticated user
router.post('/award', requireAuth(), async (req: Request, res: Response) => {
  try {
    const userId = req.user?.id;
    if (!userId) {
      return res.status(401).json({ error: 'Unauthorized' });
    }

    const { amount, activity } = req.body;

    // If amount is provided, use it; otherwise use activity type
    let xpAmount = amount;
    if (!xpAmount && activity) {
      switch (activity) {
        case 'POST_ARGUMENT':
        case 'REPLY': // legacy alias
          xpAmount = XP_VALUES.POST_ARGUMENT;
          break;
        case 'UPVOTE_RECEIVED':
          xpAmount = XP_VALUES.UPVOTE_RECEIVED;
          break;
        case 'TOP_ARGUMENT_DEBATE':
          xpAmount = XP_VALUES.TOP_ARGUMENT_DEBATE;
          break;
        case 'WINNING_SIDE':
          xpAmount = XP_VALUES.WINNING_SIDE;
          break;
        case 'JOIN_PRIVATE_DISCUSSION':
          xpAmount = XP_VALUES.JOIN_PRIVATE_DISCUSSION;
          break;
        case 'CREATE_DISCUSSION':
          xpAmount = XP_VALUES.CREATE_DISCUSSION;
          break;
        case 'CAST_VOTE':
          xpAmount = XP_VALUES.VOTE_CAST;
          break;
        default:
          return res.status(400).json({ error: 'Invalid activity type' });
      }
    }

    if (!xpAmount || xpAmount <= 0) {
      return res.status(400).json({ error: 'Invalid XP amount' });
    }

    const result = await awardXP(userId, xpAmount);

    return res.json({
      success: true,
      xp: result.xp,
      level: result.level,
      leveledUp: result.leveledUp
    });
  } catch (error) {
    console.error('Error awarding XP:', error);
    return res.status(500).json({ error: 'Failed to award XP' });
  }
});

// Get user's XP information
router.get('/info', requireAuth(), async (req: Request, res: Response) => {
  try {
    const userId = req.user?.id;
    if (!userId) {
      return res.status(401).json({ error: 'Unauthorized' });
    }

    // getUserXPInfo now creates user if they don't exist, so it should never return null
    const info = await getUserXPInfo(userId);
    
    if (!info) {
      // Fallback to default values if something goes wrong
      return res.json({
        xp: 0,
        level: 1,
        progress: { current: 0, required: 100, percentage: 0 },
        nextLevelXP: 100,
        totalUpvotesReceived: 0,
        badges: [
          {
            id: 'top_thinker',
            name: 'Top Thinker',
            emoji: '🧠',
            requiredUpvotes: 100,
            earned: false,
            progress: 0,
            progressMax: 100,
          },
        ],
      });
    }

    return res.json(info);
  } catch (error) {
    console.error('Error getting XP info:', error);
    // Return default values instead of error
    return res.json({
      xp: 0,
      level: 1,
      progress: { current: 0, required: 100, percentage: 0 },
      nextLevelXP: 100,
      totalUpvotesReceived: 0,
      badges: [
        {
          id: 'top_thinker',
          name: 'Top Thinker',
          emoji: '🧠',
          requiredUpvotes: 100,
          earned: false,
          progress: 0,
          progressMax: 100,
        },
      ],
    });
  }
});

export default router;
