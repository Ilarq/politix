/**
 * Server-to-server XP (Next.js → Express). Protect with INTERNAL_XP_SECRET.
 * Never expose the secret to the browser.
 */
import { Router, Request, Response } from 'express';
import { awardXP, applyAuthorUpvoteDelta, XP_VALUES, getUserXPInfo } from '../services/xp-service';

const router = Router();

function requireInternal(req: Request, res: Response, next: () => void): void {
  const configured = process.env.INTERNAL_XP_SECRET;
  if (!configured) {
    res.status(503).json({ error: 'Internal XP not configured' });
    return;
  }
  const header =
    (req.headers['x-internal-secret'] as string) ||
    (req.headers['authorization'] as string)?.replace(/^Bearer\s+/i, '') ||
    '';
  if (header !== configured) {
    res.status(401).json({ error: 'Unauthorized' });
    return;
  }
  next();
}

function isClerkUserId(id: unknown): id is string {
  return typeof id === 'string' && id.startsWith('user_');
}

router.post('/post-argument', requireInternal, async (req: Request, res: Response) => {
  try {
    const { userId } = req.body || {};
    if (!isClerkUserId(userId)) {
      return res.status(400).json({ error: 'Invalid userId' });
    }
    await awardXP(userId, XP_VALUES.POST_ARGUMENT);
    return res.json({ ok: true });
  } catch (e) {
    console.error('internal post-argument', e);
    return res.status(500).json({ error: 'Failed' });
  }
});

/** Same semantics as POST /api/xp/award activity (server-to-server, no Clerk session). */
router.post('/award-activity', requireInternal, async (req: Request, res: Response) => {
  try {
    const { userId, activity } = req.body || {};
    if (!isClerkUserId(userId)) {
      return res.status(400).json({ error: 'Invalid userId' });
    }
    let amount = 0;
    switch (activity) {
      case 'CREATE_DISCUSSION':
        amount = XP_VALUES.CREATE_DISCUSSION;
        break;
      case 'JOIN_PRIVATE_DISCUSSION':
        amount = XP_VALUES.JOIN_PRIVATE_DISCUSSION;
        break;
      case 'POST_ARGUMENT':
      case 'REPLY':
        amount = XP_VALUES.POST_ARGUMENT;
        break;
      case 'CAST_VOTE':
        amount = XP_VALUES.VOTE_CAST;
        break;
      default:
        return res.status(400).json({ error: 'Invalid activity' });
    }
    await awardXP(userId, amount);
    return res.json({ ok: true });
  } catch (e) {
    console.error('internal award-activity', e);
    return res.status(500).json({ error: 'Failed' });
  }
});

/** Next.js proxy uses this — no Clerk JWT on server-to-server fetch. */
router.post('/user-info', requireInternal, async (req: Request, res: Response) => {
  try {
    const { userId } = req.body || {};
    if (!isClerkUserId(userId)) {
      return res.status(400).json({ error: 'Invalid userId' });
    }
    const info = await getUserXPInfo(userId);
    return res.json(info);
  } catch (e) {
    console.error('internal user-info', e);
    return res.status(500).json({ error: 'Failed' });
  }
});

router.post('/upvote-delta', requireInternal, async (req: Request, res: Response) => {
  try {
    const { authorId, voterId, previousValue, newValue } = req.body || {};
    if (!isClerkUserId(authorId) || !isClerkUserId(voterId)) {
      return res.status(400).json({ error: 'Invalid author or voter' });
    }
    const pv =
      previousValue === null || previousValue === undefined
        ? null
        : Number(previousValue);
    const nv = Number(newValue);
    if (pv !== null && pv !== 1 && pv !== -1) {
      return res.status(400).json({ error: 'Invalid previousValue' });
    }
    if (Number.isNaN(nv) || (nv !== 0 && nv !== 1 && nv !== -1)) {
      return res.status(400).json({ error: 'Invalid newValue' });
    }
    await applyAuthorUpvoteDelta({
      authorId,
      voterId,
      previousValue: pv,
      newValue: nv,
    });
    return res.json({ ok: true });
  } catch (e) {
    console.error('internal upvote-delta', e);
    return res.status(500).json({ error: 'Failed' });
  }
});

export default router;
