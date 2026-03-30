"use client";

import React from 'react';
import { getLevelBadgeStyle } from '@/lib/xp-utils';

interface LevelBadgeProps {
  level: number;
  className?: string;
}

export function LevelBadge({ level, className = '' }: LevelBadgeProps) {
  if (!level || level < 1) return null;

  const style = getLevelBadgeStyle(level);
  
  return (
    <span 
      className={`
        ${style.bgColor} 
        ${style.textColor} 
        ${style.borderColor}
        ${style.glow ? 'shadow-lg shadow-current' : ''}
        ${style.animation}
        px-2 py-0.5 rounded text-xs font-bold inline-flex items-center border
        mr-2
        ${className}
      `}
      style={style.glow ? {
        boxShadow: `0 0 10px ${style.borderColor.replace('border-', '')}`
      } : {}}
    >
      Lv.{level}
    </span>
  );
}
