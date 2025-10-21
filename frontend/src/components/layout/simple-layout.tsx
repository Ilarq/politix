"use client";
import { SimpleSidebar } from './simple-sidebar';

interface SimpleLayoutProps {
  children: React.ReactNode;
}

export function SimpleLayout({ children }: SimpleLayoutProps) {
  return (
    <div className="min-h-screen bg-gray-50">
      <SimpleSidebar />
      <main className="md:ml-64">
        <div className="p-6">
          {children}
        </div>
      </main>
    </div>
  );
}
