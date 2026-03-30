import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

/** XP values — keep frontend `xp-utils.ts` in sync */
export const XP_VALUES = {
  /** Posting a debate hook, round message, or comment/reply */
  POST_ARGUMENT: 5,
  /** Author earns when someone upvotes their content */
  UPVOTE_RECEIVED: 2,
  /** Voter earns when casting a vote on news articles (no author XP on articles) */
  VOTE_CAST: 1,
  TOP_ARGUMENT_DEBATE: 50,
  WINNING_SIDE: 25,
  JOIN_PRIVATE_DISCUSSION: 10,
  CREATE_DISCUSSION: 5,
} as const;

export const BADGE_TOP_THINKER = {
  id: 'top_thinker',
  name: 'Top Thinker',
  emoji: '🧠',
  requiredUpvotes: 100,
} as const;

// Level progression: starting at 100, then multiplying
// Level 1: 0-99 XP
// Level 2: 100-199 XP
// etc.
export function calculateLevel(xp: number): number {
  const safeXp = Math.max(0, xp);
  if (safeXp < 100) return 1;

  let level = 2;
  let requiredXP = 100;

  while (safeXp >= requiredXP) {
    requiredXP *= 2;
    level++;
  }

  return level - 1;
}

export function getXPForLevel(level: number): number {
  if (level <= 1) return 0;
  if (level === 2) return 100;

  let requiredXP = 100;
  for (let i = 3; i <= level; i++) {
    requiredXP *= 2;
  }

  return requiredXP;
}

export function getXPForNextLevel(level: number): number {
  return getXPForLevel(level + 1);
}

export function getXPProgress(xp: number, level: number): { current: number; required: number; percentage: number } {
  const currentLevelXP = getXPForLevel(level);
  const nextLevelXP = getXPForLevel(level + 1);
  const currentProgress = xp - currentLevelXP;
  const requiredForNext = nextLevelXP - currentLevelXP;
  const percentage = Math.min(100, Math.max(0, (currentProgress / requiredForNext) * 100));

  return {
    current: currentProgress,
    required: requiredForNext,
    percentage
  };
}

export function getTopThinkerBadge(totalUpvotesReceived: number) {
  const earned = totalUpvotesReceived >= BADGE_TOP_THINKER.requiredUpvotes;
  return {
    ...BADGE_TOP_THINKER,
    earned,
    progress: Math.min(BADGE_TOP_THINKER.requiredUpvotes, totalUpvotesReceived),
    progressMax: BADGE_TOP_THINKER.requiredUpvotes,
  };
}

/**
 * When a vote flips between non-upvote and upvote, adjust author XP and badge counter.
 * Self-votes are ignored.
 */
export async function applyAuthorUpvoteDelta(params: {
  authorId: string | null | undefined;
  voterId: string;
  previousValue: number | null;
  newValue: number;
}): Promise<void> {
  const { authorId, voterId, previousValue, newValue } = params;
  if (!authorId || authorId === voterId) return;

  const wasUp = previousValue === 1;
  const nowUp = newValue === 1;
  if (wasUp === nowUp) return;

  const delta = nowUp ? 1 : -1;

  await awardXP(authorId, XP_VALUES.UPVOTE_RECEIVED * delta);

  const u = await prisma.user.findUnique({
    where: { id: authorId },
    select: { totalUpvotesReceived: true },
  });
  if (!u) return;
  await prisma.user.update({
    where: { id: authorId },
    data: {
      totalUpvotesReceived: Math.max(0, u.totalUpvotesReceived + delta),
    },
  });
}

/**
 * Award XP to a user and update their level (XP never goes below 0).
 */
export async function awardXP(userId: string, xpAmount: number): Promise<{ xp: number; level: number; leveledUp: boolean }> {
  let user = await prisma.user.findUnique({
    where: { id: userId },
    select: { xp: true, level: true }
  });

  if (!user) {
    user = await prisma.user.create({
      data: {
        id: userId,
        clerkId: userId,
        username: `user_${userId.slice(-8)}`,
        email: `${userId}@clerk.user`,
        xp: 0,
        level: 1,
        totalUpvotesReceived: 0,
      },
      select: { xp: true, level: true }
    });
  }

  const newXP = Math.max(0, user.xp + xpAmount);
  const newLevel = calculateLevel(newXP);
  const leveledUp = newLevel > user.level;

  await prisma.user.update({
    where: { id: userId },
    data: {
      xp: newXP,
      level: newLevel
    }
  });

  return {
    xp: newXP,
    level: newLevel,
    leveledUp
  };
}

/**
 * Get user's XP and level information
 */
export async function getUserXPInfo(userId: string) {
  let user = await prisma.user.findUnique({
    where: { id: userId },
    select: { xp: true, level: true, totalUpvotesReceived: true }
  });

  if (!user) {
    user = await prisma.user.create({
      data: {
        id: userId,
        clerkId: userId,
        username: `user_${userId.slice(-8)}`,
        email: `${userId}@clerk.user`,
        xp: 0,
        level: 1,
        totalUpvotesReceived: 0,
      },
      select: { xp: true, level: true, totalUpvotesReceived: true }
    });
  }

  const progress = getXPProgress(user.xp, user.level);
  const nextLevelXP = getXPForNextLevel(user.level);
  const topThinker = getTopThinkerBadge(user.totalUpvotesReceived);

  return {
    xp: user.xp,
    level: user.level,
    progress,
    nextLevelXP,
    totalUpvotesReceived: user.totalUpvotesReceived,
    badges: [topThinker],
  };
}
