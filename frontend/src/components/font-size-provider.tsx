"use client";
import { useEffect, useState } from 'react';
import { useUserPreferences } from '@/hooks/use-user-preferences';

export function FontSizeProvider({ children }: { children: React.ReactNode }) {
  const { getPreference } = useUserPreferences();
  const [isClient, setIsClient] = useState(false);

  // Ensure we're on the client side before accessing DOM
  useEffect(() => {
    setIsClient(true);
  }, []);

  useEffect(() => {
    if (!isClient) return; // Don't run on server side
    
    try {
      const savedFontSize = getPreference('fontSize', 'medium');
      const root = document.documentElement;
      
      // Force light theme
      root.classList.remove('dark');
      root.setAttribute('data-theme', 'light');
      
      // Apply font size
      root.className = root.className.replace(/font-\w+/g, '');
      root.classList.add('font-' + savedFontSize);
    } catch (e) {
      console.log('Font size initialization failed:', e);
    }
  }, [getPreference, isClient]);

  return <>{children}</>;
}
