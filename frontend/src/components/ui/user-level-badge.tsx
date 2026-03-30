"use client";

import React, { useEffect, useState } from 'react';
import { LevelBadge } from './level-badge';

interface UserLevelBadgeProps {
  userId: string | null | undefined;
  className?: string;
}

type LevelPayload = {
  level?: number;
  badges?: Array<{
    id: string;
    name: string;
    emoji: string;
    earned?: boolean;
  }>;
};

export function UserLevelBadge({ userId, className = '' }: UserLevelBadgeProps) {
  const [payload, setPayload] = useState<LevelPayload | null>(null);

  useEffect(() => {
    if (!userId || userId.startsWith('temp-') || userId.startsWith('guest-') || userId.startsWith('anon-')) {
      return;
    }

    const fetchLevel = async () => {
      try {
        const response = await fetch(`/api/users/${userId}/level`);
        if (response.ok) {
          const data = await response.json();
          setPayload(data);
        }
      } catch (error) {
        // Silently fail
      }
    };

    fetchLevel();
  }, [userId]);

  const level = payload?.level;
  const topThinker = payload?.badges?.find((b) => b.id === 'top_thinker' && b.earned);

  if (!level) return null;

  return (
    <span className={`inline-flex items-center gap-1 flex-wrap ${className}`}>
      {topThinker ? (
        <span
          className="px-1.5 py-0.5 rounded text-xs font-semibold border border-violet-400/80 bg-violet-950/40 text-violet-100"
          title={`${topThinker.name} — 100+ upvotes received`}
        >
          {topThinker.emoji} {topThinker.name}
        </span>
      ) : null}
      <LevelBadge level={level} className="" />
    </span>
  );
}
