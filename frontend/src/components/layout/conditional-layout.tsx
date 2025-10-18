"use client";

import { usePathname } from 'next/navigation';
import { Sidebar } from './sidebar';
import { PageTransition } from './page-transition';

interface ConditionalLayoutProps {
  children: React.ReactNode;
}

export function ConditionalLayout({ children }: ConditionalLayoutProps) {
  const pathname = usePathname();
  
  // Pages that should not show the sidebar
  const hideSidebarPages = [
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
      <div className="flex flex-col h-screen">
        <main className="flex-1 h-screen overflow-y-auto">
          <PageTransition>
            {children}
          </PageTransition>
        </main>
      </div>
    );
  }
  
  // Default layout with sidebar for all other pages
  return (
    <div className="flex flex-col h-screen">
      <main className="flex-1 flex">
        <Sidebar />
        <div className="flex-1 h-screen overflow-y-auto">
          <PageTransition>
            {children}
          </PageTransition>
        </div>
      </main>
    </div>
  );
}
