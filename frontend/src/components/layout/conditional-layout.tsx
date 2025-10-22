"use client";

import { usePathname } from 'next/navigation';
import { Sidebar } from './sidebar';

interface ConditionalLayoutProps {
  children: React.ReactNode;
}

export function ConditionalLayout({ children }: ConditionalLayoutProps) {
  const pathname = usePathname();
  
  // Pages that should not show the sidebar
  const hideSidebarPages = [
    '/welcome',
    '/sign-up',
    '/sign-in',
    '/sso-callback',
    '/user-profile'
  ];
  
  // Check if current path should hide sidebar
  const shouldHideSidebar = hideSidebarPages.some(page => 
    pathname.startsWith(page)
  );
  
  if (shouldHideSidebar) {
    // Full-screen layout without sidebar for auth pages
    return (
      <div className="flex flex-col min-h-screen w-full">
        <main className="flex-1 w-full overflow-y-auto">
          {children}
        </main>
      </div>
    );
  }
  
  // Default layout with sidebar for all other pages
  return (
    <div className="flex flex-col min-h-screen w-full">
      <main className="flex-1 flex w-full">
        <Sidebar />
        <div className="flex-1 w-full overflow-y-auto">
          {children}
        </div>
      </main>
    </div>
  );
}