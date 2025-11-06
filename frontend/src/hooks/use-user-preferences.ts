import { useState, useEffect, useCallback } from 'react';
import { useAuthSafe } from './use-auth-safe';

interface UserPreferences {
  [key: string]: string;
}

export function useUserPreferences() {
  const { isSignedIn, userId } = useAuthSafe();
  
  // Get user-specific localStorage key
  const getStorageKey = useCallback(() => {
    if (!userId) return 'user-preferences-anon';
    return `user-preferences-${userId}`;
  }, [userId]);
  
  const [preferences, setPreferences] = useState<UserPreferences>(() => {
    // Always start with empty preferences - never load from localStorage on init
    // This prevents cross-user contamination
    return {};
  });
  const [loading, setLoading] = useState(false);

  // Load preferences from server
  const loadPreferences = useCallback(async () => {
    if (!isSignedIn) return;
    
    setLoading(true);
    try {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 5000); // 5 second timeout
      
      const response = await fetch('/api/user-preferences', {
        signal: controller.signal
      });
      
      clearTimeout(timeoutId);
      
      if (response.ok) {
        const data = await response.json();
        const serverPreferences = data.preferences || {};
        
        // Only use server preferences - never merge with localStorage
        // This ensures each user only sees their own preferences
        setPreferences(serverPreferences);
        
        // Update localStorage with server preferences (user-specific key)
        if (typeof window !== 'undefined' && userId) {
          try {
            const storageKey = `user-preferences-${userId}`;
            localStorage.setItem(storageKey, JSON.stringify(serverPreferences));
          } catch (error) {
            // Silently fail if localStorage is unavailable
          }
        }
      } else {
      }
    } catch (error) {
      if (error instanceof Error && error.name === 'AbortError') {
        console.warn('Preferences fetch timed out');
      } else {
      }
    } finally {
      setLoading(false);
    }
  }, [isSignedIn]);

  // Save preference to server and localStorage
  const setPreference = useCallback(async (key: string, value: string) => {
    
    // Always update local state immediately
    setPreferences(prevPreferences => {
      const newPreferences = { ...prevPreferences, [key]: value };
      
      // Save to localStorage for persistence (user-specific key)
      if (typeof window !== 'undefined' && userId) {
        try {
          const storageKey = `user-preferences-${userId}`;
          localStorage.setItem(storageKey, JSON.stringify(newPreferences));
        } catch (error) {
          // Silently fail if localStorage is unavailable
        }
      }
      
      return newPreferences;
    });
    
    // Save to server if signed in
    if (isSignedIn) {
      try {
        const controller = new AbortController();
        const timeoutId = setTimeout(() => controller.abort(), 5000); // 5 second timeout
        
        const response = await fetch('/api/user-preferences', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({ key, value }),
          signal: controller.signal
        });

        clearTimeout(timeoutId);
        if (!response.ok) {
        } else {
        }
      } catch (error) {
        if (error instanceof Error && error.name === 'AbortError') {
          console.warn('Preference save timed out');
        } else {
        }
      }
    } else {
    }
  }, [isSignedIn]);

  // Get preference value
  const getPreference = useCallback((key: string, defaultValue: string = ''): string => {
    return preferences[key] || defaultValue;
  }, [preferences]);

  // Load preferences when user signs in
  useEffect(() => {
    if (isSignedIn) {
      loadPreferences();
    }
    // Don't clear preferences on sign out - keep them persistent
  }, [isSignedIn, loadPreferences]);

  return {
    preferences,
    loading,
    setPreference,
    getPreference,
  };
}