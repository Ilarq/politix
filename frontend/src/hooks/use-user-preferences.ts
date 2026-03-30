import { useState, useEffect, useCallback, useRef, useLayoutEffect } from 'react';
import { useAuthSafe, useUserSafe } from './use-auth-safe';

interface UserPreferences {
  [key: string]: string;
}

const prefsCacheKey = (userId: string) => `politix_prefs_${userId}`;

function readPrefsCache(userId: string): UserPreferences {
  if (typeof window === 'undefined') return {};
  try {
    const raw = localStorage.getItem(prefsCacheKey(userId));
    if (!raw) return {};
    const parsed = JSON.parse(raw) as unknown;
    return typeof parsed === 'object' && parsed !== null && !Array.isArray(parsed)
      ? (parsed as UserPreferences)
      : {};
  } catch {
    return {};
  }
}

function writePrefsCache(userId: string, prefs: UserPreferences) {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(prefsCacheKey(userId), JSON.stringify(prefs));
  } catch {
    // quota / private mode
  }
}

export function useUserPreferences() {
  const { isSignedIn, userId } = useAuthSafe();
  const { user, isLoaded: userLoaded } = useUserSafe();

  const [preferences, setPreferences] = useState<UserPreferences>({});
  const [loading, setLoading] = useState(false);
  const [fetchCompleted, setFetchCompleted] = useState(false);

  const isLoadingRef = useRef(false);
  const lastUserIdRef = useRef<string | null>(null);

  const loadPreferences = useCallback(async () => {
    if (!isSignedIn || !userId) return;

    if (isLoadingRef.current) {
      return;
    }

    if (lastUserIdRef.current === userId) {
      return;
    }

    isLoadingRef.current = true;
    lastUserIdRef.current = userId;
    setLoading(true);

    try {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 8000);

      const response = await fetch('/api/user-preferences', {
        headers: {
          'x-user-id': userId || '',
        },
        signal: controller.signal,
      });

      clearTimeout(timeoutId);

      if (response.ok) {
        const data = await response.json();
        const serverPreferences = data.preferences || {};
        setPreferences(serverPreferences);
        writePrefsCache(userId, serverPreferences);
      } else {
        await response.json().catch(() => ({}));
        lastUserIdRef.current = null;
      }
    } catch (error) {
      if (error instanceof Error && error.name === 'AbortError') {
        // timeout — allow retry
      }
      lastUserIdRef.current = null;
    } finally {
      setLoading(false);
      isLoadingRef.current = false;
      setFetchCompleted(true);
    }
  }, [isSignedIn, userId]);

  const setPreference = useCallback(
    async (key: string, value: string) => {
      if (isSignedIn && userId) {
        try {
          const controller = new AbortController();
          const timeoutId = setTimeout(() => controller.abort(), 8000);

          const response = await fetch('/api/user-preferences', {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              'x-user-id': userId,
            },
            body: JSON.stringify({ key, value, userId }),
            signal: controller.signal,
          });

          clearTimeout(timeoutId);

          const responseData = await response.json();

          if (!response.ok) {
            throw new Error(responseData.error || 'Failed to save preference');
          }
        } catch (error) {
          if (error instanceof Error && error.name === 'AbortError') {
            throw error;
          }
          throw error;
        }
      }

      setPreferences((prevPreferences) => {
        const next = { ...prevPreferences, [key]: value };
        if (userId) {
          writePrefsCache(userId, next);
        }
        return next;
      });
    },
    [isSignedIn, userId]
  );

  const getPreference = useCallback(
    (key: string, defaultValue: string = ''): string => {
      return preferences[key] || defaultValue;
    },
    [preferences]
  );

  /** True while signed in and we have not finished the first prefs fetch for this session (and no cached politicalAffiliation yet). */
  const affiliationPrefsPending =
    Boolean(
      isSignedIn &&
        userId &&
        !fetchCompleted &&
        preferences.politicalAffiliation === undefined
    );

  useEffect(() => {
    if (!isSignedIn || !userId) {
      setFetchCompleted(true);
      setLoading(false);
      lastUserIdRef.current = null;
      return;
    }
    setFetchCompleted(false);
    lastUserIdRef.current = null;
  }, [isSignedIn, userId]);

  // Hydrate from localStorage before paint (instant on navigation / remount)
  useLayoutEffect(() => {
    if (!isSignedIn || !userId) return;
    const cached = readPrefsCache(userId);
    setPreferences(Object.keys(cached).length > 0 ? { ...cached } : {});
  }, [isSignedIn, userId]);

  // Clerk publicMetadata often arrives before Supabase responds
  useEffect(() => {
    if (!isSignedIn || !userId || !userLoaded || !user) return;
    const fromMeta = user.publicMetadata?.politicalAffiliation;
    if (typeof fromMeta !== 'string' || !fromMeta.trim()) return;
    setPreferences((prev) => {
      if (prev.politicalAffiliation !== undefined) return prev;
      return { ...prev, politicalAffiliation: fromMeta };
    });
  }, [isSignedIn, userId, userLoaded, user]);

  useEffect(() => {
    if (!isSignedIn || !userId) return;
    loadPreferences();
  }, [isSignedIn, userId, loadPreferences]);

  return {
    preferences,
    loading,
    fetchCompleted,
    affiliationPrefsPending,
    setPreference,
    getPreference,
    loadPreferences,
  };
}
