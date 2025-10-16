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
    
    console.log('=== LOADING PREFERENCES DEBUG ===');
    setLoading(true);
    try {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 5000); // 5 second timeout
      
      const response = await fetch('/api/user-preferences', {
        signal: controller.signal
      });
      
      clearTimeout(timeoutId);
      console.log('Preferences API response status:', response.status);
      
      if (response.ok) {
        const data = await response.json();
        console.log('Preferences API data:', data);
        const serverPreferences = data.preferences || {};
        console.log('Server preferences:', serverPreferences);
        
        // Get current localStorage preferences
        let localPreferences = {};
        if (typeof window !== 'undefined') {
          try {
            const saved = localStorage.getItem('user-preferences');
            localPreferences = saved ? JSON.parse(saved) : {};
            console.log('Local preferences:', localPreferences);
          } catch {
            localPreferences = {};
          }
        }
        
        // Merge server preferences with localStorage preferences
        // Server preferences take precedence for authenticated users
        const mergedPreferences = { ...localPreferences, ...serverPreferences };
        console.log('Merged preferences:', mergedPreferences);
        setPreferences(mergedPreferences);
        
        // Update localStorage with merged preferences
        if (typeof window !== 'undefined') {
          try {
            localStorage.setItem('user-preferences', JSON.stringify(mergedPreferences));
            console.log('Updated localStorage with merged preferences');
          } catch (error) {
            console.error('Error updating localStorage:', error);
          }
        }
      } else {
        console.error('Failed to fetch preferences:', response.status, response.statusText);
      }
    } catch (error) {
      if (error instanceof Error && error.name === 'AbortError') {
        console.warn('Preferences fetch timed out');
      } else {
        console.error('Error loading preferences:', error);
      }
    } finally {
      setLoading(false);
    }
  }, [isSignedIn]);

  // Save preference to server and localStorage
  const setPreference = useCallback(async (key: string, value: string) => {
    console.log('=== SETTING PREFERENCE DEBUG ===');
    console.log('Setting preference:', key, '=', value);
    console.log('isSignedIn:', isSignedIn);
    
    // Always update local state and localStorage immediately
    setPreferences(prevPreferences => {
      const newPreferences = { ...prevPreferences, [key]: value };
      console.log('Updated local preferences:', newPreferences);
      
      // Save to localStorage for persistence
      if (typeof window !== 'undefined') {
        try {
          localStorage.setItem('user-preferences', JSON.stringify(newPreferences));
          console.log('Saved to localStorage');
        } catch (error) {
          console.error('Error saving to localStorage:', error);
        }
      }
      
      return newPreferences;
    });
    
    // Save to server if signed in
    if (isSignedIn) {
      try {
        console.log('Saving to server...');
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
        console.log('Server response status:', response.status);
        if (!response.ok) {
          console.error('Error saving preference to server:', response.status, response.statusText);
        } else {
          console.log('Successfully saved to server');
        }
      } catch (error) {
        if (error instanceof Error && error.name === 'AbortError') {
          console.warn('Preference save timed out');
        } else {
          console.error('Error saving preference:', error);
        }
      }
    } else {
      console.log('Not signed in, skipping server save');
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