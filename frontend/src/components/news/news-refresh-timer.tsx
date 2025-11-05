"use client";

import { useState, useEffect } from 'react';
import { Clock } from 'lucide-react';

interface NewsRefreshTimerProps {
  nextFetchTime: string | null;
  lastFetchTime?: string | null; // Keep for backward compatibility
  refreshIntervalMinutes?: number;
}

export function NewsRefreshTimer({ nextFetchTime, lastFetchTime, refreshIntervalMinutes = 30 }: NewsRefreshTimerProps) {
  const [timeRemaining, setTimeRemaining] = useState<number | null>(null);
  const [canRefresh, setCanRefresh] = useState(false);

  useEffect(() => {
    // Use nextFetchTime if available (global timestamp), otherwise calculate from lastFetchTime
    const targetTime = nextFetchTime || (lastFetchTime ? new Date(new Date(lastFetchTime).getTime() + refreshIntervalMinutes * 60 * 1000).toISOString() : null);
    
    if (!targetTime) {
      setTimeRemaining(null);
      setCanRefresh(true);
      return;
    }

    const calculateTimeRemaining = () => {
      const nextFetch = new Date(targetTime).getTime();
      const now = Date.now();
      const remaining = nextFetch - now;

      if (remaining <= 0) {
        setTimeRemaining(0);
        setCanRefresh(true);
      } else {
        setTimeRemaining(Math.floor(remaining / 1000)); // Convert to seconds
        setCanRefresh(false);
      }
    };

    // Calculate immediately
    calculateTimeRemaining();

    // Update every second
    const interval = setInterval(calculateTimeRemaining, 1000);

    return () => clearInterval(interval);
  }, [nextFetchTime, lastFetchTime, refreshIntervalMinutes]);

  const formatTime = (seconds: number): string => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins}:${secs.toString().padStart(2, '0')}`;
  };

  if (timeRemaining === null) {
    return null;
  }

  if (canRefresh) {
    return null; // Hide timer when ready to refresh
  }

  return (
    <div className="bg-gray-50 border border-gray-200 rounded-md px-3 py-2 mb-4">
      <div className="flex items-center gap-2">
        <Clock className="w-4 h-4 text-gray-500" />
        <p className="text-xs text-gray-600">
          Next update: <span className="font-medium text-gray-700">{formatTime(timeRemaining)}</span>
        </p>
      </div>
    </div>
  );
}

