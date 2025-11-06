import { useState, useEffect, useCallback } from 'react';
import { useAuthSafe } from './use-auth-safe';

interface UserPreferences {
  [key: string]: string;
}

export function useUserPreferences() {
  const { isSignedIn, userId } = useAuthSafe();
  
  const [preferences, setPreferences] = useState<UserPreferences>(() => {
    // Always start with empty preferences - everything comes from Supabase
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
        
        console.log('Loaded preferences from server:', serverPreferences);
        
        // Only use server preferences - everything comes from Supabase
        // No localStorage - all data is stored in Supabase
        setPreferences(serverPreferences);
      } else {
        const errorData = await response.json().catch(() => ({}));
        console.error('Failed to fetch preferences:', response.status, errorData);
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
    
    // Save to server first if signed in (to ensure it's saved before updating local state)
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
          const errorData = await response.json().catch(() => ({}));
          throw new Error(errorData.error || 'Failed to save preference');
        }
        
        const responseData = await response.json();
        console.log('Server save response:', JSON.stringify(responseData, null, 2));
        console.log('Server save successful for', key, '=', value);
        console.log('Verification status:', responseData.verified ? '✅ VERIFIED' : '❌ NOT VERIFIED');
        if (responseData.allPreferences) {
          console.log('All preferences in database:', responseData.allPreferences);
        }
        if (responseData.verificationData) {
          console.log('Verification data found:', responseData.verificationData);
        }
      } catch (error) {
        if (error instanceof Error && error.name === 'AbortError') {
          console.warn('Preference save timed out');
          throw error;
        } else {
          console.error('Error saving preference to server:', error);
          throw error;
        }
      }
    }
    
    // Update local state after server save succeeds (or if not signed in)
    // All persistence is in Supabase - no localStorage
    setPreferences(prevPreferences => {
      const newPreferences = { ...prevPreferences, [key]: value };
      return newPreferences;
    });
  }, [isSignedIn, userId]);

  // Get preference value
  const getPreference = useCallback((key: string, defaultValue: string = ''): string => {
    return preferences[key] || defaultValue;
  }, [preferences]);

  // Load preferences when user signs in or when userId changes
  // Also reload when isSignedIn becomes true (after auth loads)
  useEffect(() => {
    if (isSignedIn && userId) {
      // Add a small delay to ensure auth is fully ready
      const timer = setTimeout(() => {
        console.log('Loading preferences for user:', userId, 'isSignedIn:', isSignedIn);
        loadPreferences();
      }, 100);
      return () => clearTimeout(timer);
    }
    // Don't clear preferences on sign out - keep them persistent
  }, [isSignedIn, userId, loadPreferences]);

  return {
    preferences,
    loading,
    setPreference,
    getPreference,
    loadPreferences, // Export loadPreferences so components can manually reload
  };
}