"use client";

import React from 'react';
import { getXPProgress } from '@/lib/xp-utils';

interface XPBarProps {
  xp: number;
  level: number;
  /** Shows Top Thinker (100+ upvotes) next to level */
  topThinker?: boolean;
  className?: string;
}

export function XPBar({ xp, level, topThinker, className = '' }: XPBarProps) {
  const progress = getXPProgress(xp, level);
  
  return (
    <div className={`w-full ${className}`}>
      <div className="flex items-center justify-between mb-1">
        <span className="text-xs text-gray-500 flex items-center gap-1">
          {topThinker ? <span title="Top Thinker — 100+ upvotes received">🧠</span> : null}
          Lv.{level}
        </span>
        <span className="text-xs text-gray-400">{progress.current}/{progress.required}</span>
      </div>
      <div className="w-full bg-gray-200 rounded-full h-1.5 overflow-hidden">
        <div
          className="h-full bg-gradient-to-r from-blue-500 to-purple-500 transition-all duration-500 ease-out"
          style={{ width: `${progress.percentage}%` }}
        />
      </div>
    </div>
  );
}
