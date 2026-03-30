// XP values for different activities (matching backend)
export const XP_VALUES = {
  POST_ARGUMENT: 5,
  UPVOTE_RECEIVED: 2,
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

// Level progression calculation (matching backend)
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

// Get badge style based on level
export function getLevelBadgeStyle(level: number): {
  bgColor: string;
  textColor: string;
  borderColor: string;
  glow: boolean;
  animation: string;
} {
  if (level >= 50) {
    return {
      bgColor: 'bg-gradient-to-r from-purple-600 to-pink-600',
      textColor: 'text-white',
      borderColor: 'border-purple-400',
      glow: true,
      animation: 'animate-pulse'
    };
  } else if (level >= 30) {
    return {
      bgColor: 'bg-gradient-to-r from-yellow-400 to-orange-500',
      textColor: 'text-white',
      borderColor: 'border-yellow-300',
      glow: true,
      animation: ''
    };
  } else if (level >= 20) {
    return {
      bgColor: 'bg-gradient-to-r from-blue-500 to-cyan-500',
      textColor: 'text-white',
      borderColor: 'border-blue-300',
      glow: false,
      animation: ''
    };
  } else if (level >= 10) {
    return {
      bgColor: 'bg-green-500',
      textColor: 'text-white',
      borderColor: 'border-green-300',
      glow: false,
      animation: ''
    };
  } else if (level >= 5) {
    return {
      bgColor: 'bg-blue-500',
      textColor: 'text-white',
      borderColor: 'border-blue-300',
      glow: false,
      animation: ''
    };
  } else {
    return {
      bgColor: 'bg-gray-500',
      textColor: 'text-white',
      borderColor: 'border-gray-300',
      glow: false,
      animation: ''
    };
  }
}
