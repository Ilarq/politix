import { useState, useEffect, useCallback } from 'react';
import { useAuth } from '@clerk/nextjs';

interface UserPreferences {
  [key: string]: string;
}

export function useUserPreferences() {
  const { isSignedIn, userId } = useAuth();
  const [preferences, setPreferences] = useState<UserPreferences>({});
  const [loading, setLoading] = useState(false);

  // Load preferences from server
  const loadPreferences = useCallback(async () => {
    if (!isSignedIn) return;
    
    setLoading(true);
    try {
      const response = await fetch('/api/user-preferences');
      if (response.ok) {
        const data = await response.json();
        setPreferences(data.preferences || {});
      }
    } catch (error) {
      console.error('Error loading preferences:', error);
    } finally {
      setLoading(false);
    }
  }, [isSignedIn]);

  // Save preference to server
  const setPreference = useCallback(async (key: string, value: string) => {
    if (!isSignedIn) return;
    
    try {
      const response = await fetch('/api/user-preferences', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ key, value }),
      });

      if (response.ok) {
        // Update local state
        setPreferences(prev => ({ ...prev, [key]: value }));
      }
    } catch (error) {
      console.error('Error saving preference:', error);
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
    } else {
      setPreferences({});
    }
  }, [isSignedIn, loadPreferences]);

  return {
    preferences,
    loading,
    setPreference,
    getPreference,
  };
}