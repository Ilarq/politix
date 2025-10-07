import { useState, useEffect, useCallback } from 'react';
import { useAuth } from '@clerk/nextjs';

interface UserPreferences {
  [key: string]: string;
}

export function useUserPreferences() {
  const { isSignedIn, userId } = useAuth();
  const [preferences, setPreferences] = useState<UserPreferences>({});
  const [loading, setLoading] = useState(true);
  const [sessionId, setSessionId] = useState<string | null>(null);

  // Generate or get session ID for anonymous users
  useEffect(() => {
    if (!isSignedIn) {
      let storedSessionId = sessionStorage.getItem('politix_session_id');
      if (!storedSessionId) {
        storedSessionId = `session-${Date.now()}-${Math.random().toString(36).substr(2, 5)}`;
        sessionStorage.setItem('politix_session_id', storedSessionId);
      }
      setSessionId(storedSessionId);
    } else {
      setSessionId(null);
    }
  }, [isSignedIn]);

  // Load preferences from Supabase
  const loadPreferences = useCallback(async () => {
    try {
      const headers: Record<string, string> = {};
      if (sessionId) {
        headers['x-session-id'] = sessionId;
      }

      const response = await fetch('/api/user-preferences', {
        headers
      });

      if (response.ok) {
        const data = await response.json();
        setPreferences(data.preferences || {});
      }
    } catch (error) {
      console.error('Error loading preferences:', error);
    } finally {
      setLoading(false);
    }
  }, [sessionId]);

  // Save preference to Supabase
  const setPreference = useCallback(async (key: string, value: string) => {
    try {
      const headers: Record<string, string> = {
        'Content-Type': 'application/json'
      };
      if (sessionId) {
        headers['x-session-id'] = sessionId;
      }

      const response = await fetch('/api/user-preferences', {
        method: 'POST',
        headers,
        body: JSON.stringify({
          preferenceKey: key,
          preferenceValue: value
        })
      });

      if (response.ok) {
        setPreferences(prev => ({ ...prev, [key]: value }));
      }
    } catch (error) {
      console.error('Error saving preference:', error);
    }
  }, [sessionId]);

  // Get preference value
  const getPreference = useCallback((key: string, defaultValue: string = '') => {
    return preferences[key] || defaultValue;
  }, [preferences]);

  // Load preferences when component mounts or session changes
  useEffect(() => {
    loadPreferences();
  }, [loadPreferences]);

  return {
    preferences,
    loading,
    setPreference,
    getPreference,
    sessionId
  };
}
