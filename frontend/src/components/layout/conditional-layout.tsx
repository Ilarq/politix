"use client";

import { useState } from 'react';
import { usePathname } from 'next/navigation';
import { Sidebar } from './sidebar';
import { Menu } from 'lucide-react';
import { useIsMobile } from '@/hooks/use-is-mobile';

interface ConditionalLayoutProps {
  children: React.ReactNode;
}

export function ConditionalLayout({ children }: ConditionalLayoutProps) {
  const pathname = usePathname();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const isMobile = useIsMobile();

  const hideSidebarPages = [
    '/welcome',
    '/sign-up',
    '/sign-in',
    '/sso-callback',
    '/user-profile',
  ];

  const shouldHideSidebar = hideSidebarPages.some((page) =>
    pathname.startsWith(page)
  );

  if (shouldHideSidebar) {
    return (
      <div className="flex flex-col min-h-screen w-full">
        <main className="flex-1 w-full overflow-y-auto pb-safe">{children}</main>
      </div>
    );
  }

  return (
    <div className="flex min-h-screen w-full flex-col md:flex-row">
      {isMobile && (
        <header className="sticky top-0 z-50 flex items-center justify-between border-b border-gray-200 bg-white px-4 py-3 md:hidden dark:border-border dark:bg-card">
          <button
            type="button"
            onClick={() => setSidebarOpen(true)}
            className="rounded-md p-2 transition-colors hover:bg-gray-100 dark:hover:bg-muted"
            aria-label="Open sidebar"
          >
            <Menu size={24} />
          </button>
          <h1 className="text-lg font-semibold">Politix</h1>
          <div className="w-10" />
        </header>
      )}

      {isMobile && sidebarOpen && (
        <button
          type="button"
          className="fixed inset-0 z-40 bg-black/50 md:hidden"
          aria-label="Close sidebar overlay"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      <Sidebar
        isMobile={isMobile}
        mobileOpen={sidebarOpen}
        onMobileOpenChange={setSidebarOpen}
      />

      <main className="min-w-0 flex-1 overflow-y-auto pb-safe md:pl-64">
        {children}
      </main>
    </div>
  );
}
