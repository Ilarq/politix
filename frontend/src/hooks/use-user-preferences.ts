import { useState, useEffect, useCallback } from 'react';
import { useAuth } from '@clerk/nextjs';

// Check if offline mode is enabled
function isOfflineMode(): boolean {
  if (typeof window === 'undefined') return false;
  return localStorage.getItem('politix_offline_mode') === 'true';
}

interface UserPreferences {
  [key: string]: string;
}

export function useUserPreferences() {
  const { isSignedIn, userId } = useAuth();
  const [preferences, setPreferences] = useState<UserPreferences>({});
  const [loading, setLoading] = useState(false);
  const [sessionId, setSessionId] = useState<string | null>(null);
  const [pendingOperations, setPendingOperations] = useState<Array<{key: string, value: string}>>([]);
  const [isClient, setIsClient] = useState(false);
  const [offlineMode, setOfflineMode] = useState(false);

  // Ensure we're on the client side before accessing browser APIs
  useEffect(() => {
    setIsClient(true);
    setOfflineMode(isOfflineMode());
  }, []);

  // Generate or get session ID for all users (as fallback for signed-in users)
  useEffect(() => {
    if (!isClient) return; // Don't run on server side
    
    let storedSessionId = sessionStorage.getItem('politix_session_id');
    if (!storedSessionId) {
      storedSessionId = `session-${Date.now()}-${Math.random().toString(36).substr(2, 5)}`;
      sessionStorage.setItem('politix_session_id', storedSessionId);
    }
    setSessionId(storedSessionId);
  }, [isClient]); // Remove isSignedIn dependency to prevent re-runs

  // Process pending operations when sessionId becomes available
  useEffect(() => {
    if (sessionId && pendingOperations.length > 0) {
      const operationsToProcess = [...pendingOperations];
      setPendingOperations([]);
      
      operationsToProcess.forEach(({ key, value }) => {
        // Call setPreference directly without going through the hook to avoid infinite loop
        const processOperation = async () => {
          try {
            const headers: Record<string, string> = {
              'Content-Type': 'application/json',
              'x-session-id': sessionId
            };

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
            // Silent error handling
          }
        };
        
        processOperation();
      });
    }
  }, [sessionId, pendingOperations.length]); // Only depend on sessionId and pendingOperations length

  // Load preferences from Supabase
  const loadPreferences = useCallback(async () => {
    // Only load preferences if we have a session ID and not already loading
    if (!sessionId || loading) {
      return;
    }

    setLoading(true);
    try {
      // In offline mode, load preferences from localStorage
      if (offlineMode) {
        const storedPrefs = localStorage.getItem('politix_offline_preferences');
        if (storedPrefs) {
          setPreferences(JSON.parse(storedPrefs));
        }
        setLoading(false);
        return;
      }

      const headers: Record<string, string> = {};
      // Always send session ID as fallback
      headers['x-session-id'] = sessionId;

      const response = await fetch('/api/user-preferences', {
        headers
      });

      if (response.ok) {
        const data = await response.json();
        setPreferences(data.preferences || {});
      }
    } catch (error) {
      // Silent error handling
    } finally {
      setLoading(false);
    }
  }, [sessionId, offlineMode]); // Added offlineMode to dependencies

  // Save preference to Supabase
  const setPreference = useCallback(async (key: string, value: string) => {
    // If no session ID, queue the operation
    if (!sessionId) {
      setPendingOperations(prev => [...prev, { key, value }]);
      return;
    }

    try {
      // In offline mode, save to localStorage
      if (offlineMode) {
        const currentPrefs = { ...preferences, [key]: value };
        localStorage.setItem('politix_offline_preferences', JSON.stringify(currentPrefs));
        setPreferences(currentPrefs);
        return;
      }

      const headers: Record<string, string> = {
        'Content-Type': 'application/json',
        'x-session-id': sessionId
      };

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
      // Silent error handling
    }
  }, [sessionId, offlineMode, preferences]);

  // Get preference value
  const getPreference = useCallback((key: string, defaultValue: string = '') => {
    return preferences[key] || defaultValue;
  }, [preferences]);

  // Load preferences when sessionId is set
  useEffect(() => {
    if (sessionId) {
      loadPreferences();
    }
  }, [sessionId]); // Only depend on sessionId to prevent infinite loop

  return {
    preferences,
    loading,
    setPreference,
    getPreference,
    sessionId,
    offlineMode
  };
}