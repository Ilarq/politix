'use client';

/**
 * Global XP state — provider must stay mounted so `politix-xp-refresh` is always handled.
 * Previously useXP lived only in SidebarXPBar; when the sidebar was collapsed/closed, the
 * listener unmounted and the bar never refetched after votes.
 */

import React, {
  createContext,
  useContext,
  useState,
  useEffect,
  useCallback,
  type ReactNode,
} from 'react';
import { useUser } from '@clerk/nextjs';

export interface XPBadgeInfo {
  id: string;
  name: string;
  emoji: string;
  requiredUpvotes: number;
  earned: boolean;
  progress: number;
  progressMax: number;
}

export interface XPInfo {
  xp: number;
  level: number;
  progress: {
    current: number;
    required: number;
    percentage: number;
  };
  nextLevelXP: number;
  totalUpvotesReceived?: number;
  badges?: XPBadgeInfo[];
}

interface XPContextValue {
  xpInfo: XPInfo | null;
  loading: boolean;
  error: string | null;
  refetch: (silent?: boolean) => Promise<void>;
}

const XPContext = createContext<XPContextValue | null>(null);

export function XPProvider({ children }: { children: ReactNode }) {
  const { user, isSignedIn } = useUser();
  const [xpInfo, setXpInfo] = useState<XPInfo | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchXPInfo = useCallback(async (silent = false) => {
    if (!isSignedIn || !user) {
      setLoading(false);
      return;
    }
    try {
      if (!silent) setLoading(true);
      const response = await fetch('/api/xp/info', {
        cache: 'no-store',
        credentials: 'same-origin',
      });
      if (!response.ok) {
        throw new Error('Failed to fetch XP info');
      }
      const data = (await response.json()) as XPInfo;
      setXpInfo(data);
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to fetch XP info');
      setXpInfo({
        xp: 0,
        level: 1,
        progress: { current: 0, required: 100, percentage: 0 },
        nextLevelXP: 100,
        totalUpvotesReceived: 0,
        badges: [],
      });
    } finally {
      if (!silent) setLoading(false);
    }
  }, [isSignedIn, user]);

  useEffect(() => {
    if (!isSignedIn || !user) {
      setLoading(false);
      return;
    }

    void fetchXPInfo(false);

    const interval = setInterval(() => void fetchXPInfo(true), 10000);

    const onRefresh = () => {
      void fetchXPInfo(true);
    };
    window.addEventListener('politix-xp-refresh', onRefresh);
    return () => {
      clearInterval(interval);
      window.removeEventListener('politix-xp-refresh', onRefresh);
    };
  }, [isSignedIn, user, fetchXPInfo]);

  const value: XPContextValue = {
    xpInfo,
    loading,
    error,
    refetch: fetchXPInfo,
  };

  return <XPContext.Provider value={value}>{children}</XPContext.Provider>;
}

export function useXP(): XPContextValue {
  const ctx = useContext(XPContext);
  if (!ctx) {
    throw new Error('useXP must be used within an XPProvider');
  }
  return ctx;
}
