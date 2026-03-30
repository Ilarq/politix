"use client";
import React, { useState, useEffect, useLayoutEffect } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { cn } from '@/lib/utils';
import { useUser, useClerk } from '@clerk/nextjs';
import { useAuthSafe } from '@/hooks/use-auth-safe';
import { MessageSquare, MessageCircle, LineChart, Settings as SettingsIcon, LogIn, LogOut, User, ChevronDown, UserCog, Sparkles, Mic } from 'lucide-react';
import { FeedbackModal } from './feedback-modal';
import { XPBar } from '@/components/ui/xp-bar';
import { useXP } from '@/hooks/use-xp';

const navLinks = [
  { href: '/', label: 'Home', icon: (
    <svg width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M3 9.5L10 4l7 5.5V17a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V9.5Z" /><path d="M9 22V12h2v10" /></svg>
  ) },
  { href: '/for-you', label: 'For You', icon: (
    <Sparkles size={20} />
  ) },
  { href: '/debate', label: 'Live Debate', icon: (
    <Mic size={20} aria-hidden />
  ) },
  { href: '/discussions', label: 'Discussions', icon: (
    <MessageSquare size={20} />
  ) },
  { href: '/stocks', label: 'Stocks', icon: (
    <LineChart size={20} />
  ) },
  { href: '/presidents', label: 'Presidents', icon: (
    <svg width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="10" cy="7" r="4" /><path d="M2 19a8 8 0 0 1 16 0" /></svg>
  ) },
];

/** Set to `true` when XP bar + `/api/xp/info` are ready to show again */
const SHOW_XP_BAR = false;

const SIDEBAR_COLLAPSED_KEY = 'politix_sidebar_collapsed_v1';

function readCollapsedFromStorage(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    return localStorage.getItem(SIDEBAR_COLLAPSED_KEY) === '1';
  } catch {
    return false;
  }
}

// XP Bar Component for Sidebar
function SidebarXPBar() {
  const { xpInfo, loading } = useXP();

  if (loading || !xpInfo) {
    return (
      <div className="mb-3 px-2">
        <div className="w-full bg-gray-200 rounded-full h-1.5">
          <div className="h-full bg-gray-300 rounded-full w-0" />
        </div>
      </div>
    );
  }

  return (
    <div className="mb-3 px-2">
      <XPBar
        xp={xpInfo.xp}
        level={xpInfo.level}
        topThinker={xpInfo.badges?.some((b) => b.id === 'top_thinker' && b.earned)}
      />
    </div>
  );
}

// Custom Profile Dropdown Component
function CustomProfileDropdown({
  collapsed,
  onNavigate,
}: {
  collapsed: boolean;
  onNavigate?: () => void;
}) {
  const [isOpen, setIsOpen] = useState(false);
  const [isClient, setIsClient] = useState(false);
  const router = useRouter();
  const { user, isSignedIn } = useUser();
  const { signOut } = useClerk();

  useEffect(() => {
    setIsClient(true);
  }, []);

  // Close dropdown when clicking outside
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (isOpen) {
        const target = event.target as Element;
        if (!target.closest('.profile-dropdown')) {
          setIsOpen(false);
        }
      }
    };

    if (isOpen) {
      document.addEventListener('mousedown', handleClickOutside);
      return () => document.removeEventListener('mousedown', handleClickOutside);
    }
  }, [isOpen]);

  const handleSignOut = async () => {
    try {
      setIsOpen(false);
      onNavigate?.();
      await signOut();
      // Redirect to welcome page after sign out
      router.push('/welcome');
    } catch (error) {
      onNavigate?.();
      router.push('/welcome');
    }
  };

  const handleProfileClick = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsOpen(!isOpen);
  };

  const handleClerkProfileClick = () => {
    setIsOpen(false);
    onNavigate?.();
    router.push('/account-settings');
  };

  if (!isClient || !isSignedIn || !user) {
    return null;
  }

  return (
    <div className="relative profile-dropdown">
      <button
        onClick={handleProfileClick}
        className={cn(
          'flex w-full items-center rounded-lg px-3 py-2 text-lg font-medium text-foreground transition-colors hover:bg-primary/10 whitespace-nowrap',
          collapsed && 'justify-center px-2 text-base',
          !collapsed && 'gap-3'
        )}
      >
        {!collapsed ? (
          <>
            {/* Same icon→label gap as nav links (gap-3); flex-1 on wrapper keeps chevron aligned end */}
            <div className="flex min-w-0 flex-1 items-center gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center">
                {user.imageUrl ? (
                  <img
                    src={user.imageUrl}
                    alt="Profile"
                    className="h-10 w-10 rounded-full object-cover"
                  />
                ) : (
                  <div className="flex h-10 w-10 items-center justify-center rounded-full bg-primary/20">
                    <User className="h-5 w-5 text-primary" />
                  </div>
                )}
              </div>
              <span className="min-w-0 truncate">{user.username || user.firstName || 'User'}</span>
            </div>
            <ChevronDown className={cn('h-4 w-4 shrink-0 transition-transform', isOpen && 'rotate-180')} />
          </>
        ) : (
          <div className="flex h-10 w-10 shrink-0 items-center justify-center">
            {user.imageUrl ? (
              <img
                src={user.imageUrl}
                alt="Profile"
                className="h-10 w-10 rounded-full object-cover"
              />
            ) : (
              <div className="flex h-10 w-10 items-center justify-center rounded-full bg-primary/20">
                <User className="h-5 w-5 text-primary" />
              </div>
            )}
          </div>
        )}
      </button>

      {/* Dropdown Menu */}
      {isOpen && (
        <div className="fixed bottom-4 left-4 right-4 md:absolute md:bottom-full md:left-0 md:right-0 md:mb-2 bg-card border border-border rounded-lg shadow-lg z-[9999]">
          <div className="py-2">
            <button
              onClick={handleClerkProfileClick}
              className="w-full px-4 py-2 text-left text-sm hover:bg-primary/10 flex items-center gap-2"
            >
              <UserCog className="w-4 h-4" />
              Account Settings
            </button>
            <hr className="my-1 border-border" />
            <button
              onClick={handleSignOut}
              className="w-full px-4 py-2 text-left text-sm hover:bg-primary/10 flex items-center gap-2 text-red-600"
            >
              <LogOut className="w-4 h-4" />
              Sign Out
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

export function Sidebar({
  isMobile = false,
  mobileOpen = false,
  onMobileOpenChange,
}: {
  isMobile?: boolean;
  mobileOpen?: boolean;
  onMobileOpenChange?: (open: boolean) => void;
} = {}) {
  const [collapsed, setCollapsed] = useState(false);
  const [feedbackOpen, setFeedbackOpen] = useState(false);
  const pathname = usePathname();
  const router = useRouter();
  const { isSignedIn } = useAuthSafe();

  useLayoutEffect(() => {
    setCollapsed(readCollapsedFromStorage());
  }, []);

  const setCollapsedPersisted = (next: boolean) => {
    setCollapsed(next);
    try {
      localStorage.setItem(SIDEBAR_COLLAPSED_KEY, next ? '1' : '0');
    } catch {
      // ignore
    }
  };

  const closeMobile = () => {
    onMobileOpenChange?.(false);
  };

  /** Drawer visible: always on desktop; on mobile only when `mobileOpen`. */
  const drawerOpen = !isMobile || mobileOpen;

  return (
    <>
      <aside
        className={cn(
          'fixed top-0 left-0 h-screen bg-card border-r border-border shadow-lg transform transition-transform duration-200 ease-out flex flex-col gap-2',
          drawerOpen ? 'z-50 translate-x-0' : 'z-40 -translate-x-full',
          'md:shadow-none',
          collapsed && !isMobile ? 'w-20 p-2 md:w-20' : 'w-64 p-6 md:w-64'
        )}
        aria-label="Sidebar navigation"
        aria-hidden={isMobile && !mobileOpen}
      >
        <div className="flex items-center justify-between mb-8">
          <span className={cn("font-bold text-primary transition-all flex items-center gap-2", collapsed ? 'text-2xl justify-center w-full' : 'text-2xl md:text-3xl')}>{collapsed ? <span>P</span> : <span>Politix</span>}</span>
          <button
            type="button"
            className="md:hidden p-2 rounded bg-secondary text-secondary-foreground"
            onClick={closeMobile}
            aria-label="Close sidebar"
          >
            <svg width="24" height="24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="feather feather-x"><line x1="18" y1="6" x2="6" y2="18" /><line x1="6" y1="6" x2="18" y2="18" /></svg>
          </button>
          {/* Collapse/Expand button for desktop */}
          <button
            type="button"
            className="hidden md:inline-flex p-2 rounded bg-secondary text-secondary-foreground ml-2"
            onClick={() => setCollapsedPersisted(!collapsed)}
            aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
          >
            {collapsed ? (
              <svg width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><polyline points="15 18 9 12 15 6" /></svg>
            ) : (
              <svg width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><polyline points="9 18 15 12 9 6" /></svg>
            )}
          </button>
        </div>
        <nav className="flex flex-col gap-2 flex-1">
          {navLinks.map((link) => {
            const isActive = pathname === link.href;
            return (
              <Link
                key={link.href}
                href={link.href}
                prefetch
                onClick={closeMobile}
                className={cn(
                  "flex items-center gap-3 rounded-lg px-3 py-2 text-lg font-medium text-foreground hover:bg-primary/10 transition-colors duration-150 ease-out whitespace-nowrap group relative cursor-pointer w-full text-left",
                  collapsed && 'justify-center px-2 text-base',
                  isActive && 'bg-gradient-to-r from-primary/20 to-primary/10 text-primary shadow-md border border-primary/20'
                )}
                style={{ pointerEvents: 'auto', zIndex: 9999 }}
              >
                <span className={cn(
                  "flex items-center justify-center w-10 h-10 min-w-[40px] min-h-[40px] transition-transform duration-150 ease-out",
                  isActive && 'scale-110',
                  "group-hover:scale-105"
                )}>{link.icon}</span>
                {!collapsed && (
                  <span className={cn(
                    "truncate transition-[font-weight,opacity] duration-150 ease-out",
                    isActive && 'font-semibold'
                  )}>{link.label}</span>
                )}
                {isActive && !collapsed && (
                  <div className="absolute -left-2 top-1/2 -translate-y-1/2 w-1 h-6 bg-primary rounded-r-full shadow-sm" />
                )}
              </Link>
            );
          })}
          <Link
            href="/settings"
            prefetch
            onClick={closeMobile}
            className={cn(
              "flex items-center gap-3 rounded-lg px-3 py-2 text-lg font-medium text-foreground hover:bg-primary/10 transition-colors duration-150 ease-out whitespace-nowrap group relative cursor-pointer w-full text-left",
              collapsed && 'justify-center px-2 text-base',
              pathname === '/settings' && 'bg-gradient-to-r from-primary/20 to-primary/10 text-primary shadow-md border border-primary/20'
            )}
            style={{ pointerEvents: 'auto', zIndex: 9999 }}
          >
            <span className={cn(
              "flex items-center justify-center w-10 h-10 min-w-[40px] min-h-[40px] transition-transform duration-150 ease-out",
              pathname === '/settings' && 'scale-110',
              "group-hover:scale-105"
            )}>
              <SettingsIcon size={20} />
            </span>
            {!collapsed && (
              <span className={cn(
                "truncate transition-[font-weight,opacity] duration-150 ease-out",
                pathname === '/settings' && 'font-semibold'
              )}>Settings</span>
            )}
            {pathname === '/settings' && !collapsed && (
              <div className="absolute -left-2 top-1/2 -translate-y-1/2 w-1 h-6 bg-primary rounded-r-full shadow-sm" />
            )}
          </Link>
          {isSignedIn ? (
            <CustomProfileDropdown collapsed={collapsed} onNavigate={closeMobile} />
          ) : (
            <button
              type="button"
              onClick={() => {
                router.push('/welcome');
                closeMobile();
              }}
              className={cn(
                "flex items-center gap-3 rounded px-3 py-2 text-lg font-medium text-foreground hover:bg-primary/10 transition-colors whitespace-nowrap",
                collapsed && 'justify-center px-2 text-base'
              )}
            >
              <span className="flex items-center justify-center w-10 h-10 min-w-[40px] min-h-[40px]">
                <LogIn size={20} />
              </span>
              {!collapsed && <span className="truncate">Sign Up</span>}
            </button>
          )}
        </nav>
        {/* XP Bar — hidden until XP pipeline is stable (see SHOW_XP_BAR) */}
        {SHOW_XP_BAR && isSignedIn && !collapsed && <SidebarXPBar />}
      </aside>
      {/* Feedback Button absolutely at the bottom */}
      {drawerOpen && !collapsed && (
        <button
          type="button"
          className="fixed bottom-0 left-0 z-50 flex w-64 items-center justify-center bg-primary p-4 font-medium text-black transition hover:bg-gray-200 md:w-64"
          style={{ borderTopLeftRadius: '1rem' }}
          onClick={() => {
            setFeedbackOpen(true);
          }}
        >
          <MessageCircle className="mr-2" size={20} />
          Submit Feedback
        </button>
      )}
      <FeedbackModal open={feedbackOpen} onClose={() => {
        setFeedbackOpen(false);
      }} />
    </>
  );
} 