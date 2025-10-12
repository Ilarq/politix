import { useState, useEffect, useCallback } from 'react';
import { useAuthSafe } from './use-auth-safe';

interface UserPreferences {
  [key: string]: string;
}

export function useUserPreferences() {
  const { isSignedIn, userId } = useAuthSafe();
  const [preferences, setPreferences] = useState<UserPreferences>(() => {
    // Load preferences from localStorage on initialization
    if (typeof window !== 'undefined') {
      try {
        const saved = localStorage.getItem('user-preferences');
        return saved ? JSON.parse(saved) : {};
      } catch {
        return {};
      }
    }
    return {};
  });
  const [loading, setLoading] = useState(false);

  // Load preferences from server
  const loadPreferences = useCallback(async () => {
    if (!isSignedIn) return;
    
    setLoading(true);
    try {
      const response = await fetch('/api/user-preferences');
      if (response.ok) {
        const data = await response.json();
        const serverPreferences = data.preferences || {};
        
        // Merge server preferences with localStorage preferences
        // Server preferences take precedence for authenticated users
        const mergedPreferences = { ...preferences, ...serverPreferences };
        setPreferences(mergedPreferences);
        
        // Update localStorage with merged preferences
        if (typeof window !== 'undefined') {
          try {
            localStorage.setItem('user-preferences', JSON.stringify(mergedPreferences));
          } catch (error) {
            console.error('Error updating localStorage:', error);
          }
        }
      }
    } catch (error) {
      console.error('Error loading preferences:', error);
    } finally {
      setLoading(false);
    }
  }, [isSignedIn, preferences]);

  // Save preference to server and localStorage
  const setPreference = useCallback(async (key: string, value: string) => {
    // Always update local state and localStorage immediately
    const newPreferences = { ...preferences, [key]: value };
    setPreferences(newPreferences);
    
    // Save to localStorage for persistence
    if (typeof window !== 'undefined') {
      try {
        localStorage.setItem('user-preferences', JSON.stringify(newPreferences));
      } catch (error) {
        console.error('Error saving to localStorage:', error);
      }
    }
    
    // Save to server if signed in
    if (isSignedIn) {
      try {
        const response = await fetch('/api/user-preferences', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({ key, value }),
        });

        if (!response.ok) {
          console.error('Error saving preference to server');
        }
      } catch (error) {
        console.error('Error saving preference:', error);
      }
    }
  }, [isSignedIn, preferences]);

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