"use client";
import { useEffect } from 'react';
import { useUserPreferences } from '@/hooks/use-user-preferences';

export function FontSizeProvider({ children }: { children: React.ReactNode }) {
  const { getPreference } = useUserPreferences();

  useEffect(() => {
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
  }, [getPreference]);

  return <>{children}</>;
}
