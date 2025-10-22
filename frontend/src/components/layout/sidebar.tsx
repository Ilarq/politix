"use client";
import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { cn } from '@/lib/utils';
import Image from 'next/image';
import { UserButton, useUser, useClerk } from '@clerk/nextjs';
import { useAuthSafe } from '@/hooks/use-auth-safe';
import { MessageSquare, MessageCircle, LineChart, Settings as SettingsIcon, LogIn, LogOut, User, ChevronDown, UserCog } from 'lucide-react';
import { FeedbackModal } from './feedback-modal';

const navLinks = [
  { href: '/', label: 'Home', icon: (
    <svg width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M3 9.5L10 4l7 5.5V17a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V9.5Z" /><path d="M9 22V12h2v10" /></svg>
  ) },
  { href: '/discussions', label: 'Discussions', icon: (
    <MessageSquare size={20} />
  ) },
  { href: '/presidents', label: 'Presidents', icon: (
    <svg width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="10" cy="7" r="4" /><path d="M2 19a8 8 0 0 1 16 0" /></svg>
  ) },
  { href: '/stocks', label: 'Stocks', icon: (
    <LineChart size={20} />
  ) },
];

// Custom Profile Dropdown Component
function CustomProfileDropdown({ collapsed }: { collapsed: boolean }) {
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
      await signOut();
      // Redirect to welcome page after sign out
      router.push('/welcome');
    } catch (error) {
      console.error('Error signing out:', error);
      // Fallback: redirect to welcome page
      router.push('/welcome');
    }
  };

  const handleProfileClick = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsOpen(!isOpen);
  };

  const handleSettingsClick = () => {
    setIsOpen(false);
    router.push('/settings');
  };

  const handleClerkProfileClick = () => {
    setIsOpen(false);
    // Navigate to custom account settings page that keeps sidebar visible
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
          "flex items-center gap-3 rounded px-3 py-2 text-lg font-medium text-foreground hover:bg-primary/10 transition-colors whitespace-nowrap mb-2 w-full",
          collapsed && 'justify-center px-2 text-base'
        )}
      >
        <div className="flex items-center justify-center w-10 h-10 min-w-[40px] min-h-[40px]">
          {user.imageUrl ? (
            <img
              src={user.imageUrl}
              alt="Profile"
              className="w-full h-full rounded-full object-cover"
            />
          ) : (
            <div className="w-full h-full bg-primary/20 rounded-full flex items-center justify-center">
              <User className="w-5 h-5 text-primary" />
            </div>
          )}
        </div>
        {!collapsed && (
          <>
            <span className="truncate">{user.username || user.firstName || 'User'}</span>
            <ChevronDown className={cn("w-4 h-4 transition-transform", isOpen && "rotate-180")} />
          </>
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
            <button
              onClick={handleSettingsClick}
              className="w-full px-4 py-2 text-left text-sm hover:bg-primary/10 flex items-center gap-2"
            >
              <SettingsIcon className="w-4 h-4" />
              App Settings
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

export function Sidebar() {
  const [open, setOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(false);
  const [feedbackOpen, setFeedbackOpen] = useState(false);
  const [isClient, setIsClient] = useState(false);
  const pathname = usePathname();
  const router = useRouter();
  const { isSignedIn } = useAuthSafe();

  // Ensure we're on the client side before checking pathname
  useEffect(() => {
    setIsClient(true);
  }, []);

  // Always show sidebar for navigation - don't hide it based on auth state
  // Users should be able to navigate to other pages even when not signed in

  return (
    <>
      {/* Hamburger button for mobile */}
      <button
        className="fixed top-4 left-4 z-40 md:hidden p-2 rounded bg-primary text-primary-foreground shadow-lg"
        onClick={() => setOpen(true)}
        aria-label="Open sidebar"
      >
        <svg width="24" height="24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="feather feather-menu"><line x1="3" y1="12" x2="21" y2="12" /><line x1="3" y1="6" x2="21" y2="6" /><line x1="3" y1="18" x2="21" y2="18" /></svg>
      </button>

      {/* Overlay for mobile */}
      {open && (
        <div
          className="fixed inset-0 z-30 bg-black/40 md:hidden"
          onClick={() => setOpen(false)}
        />
      )}

      {/* Sidebar */}
      <aside
        className={cn(
          'fixed top-0 left-0 z-40 h-screen bg-card border-r border-border shadow-lg transform transition-transform duration-300 ease-in-out flex flex-col gap-2 md:translate-x-0 md:static md:shadow-none md:block',
          open ? 'translate-x-0' : '-translate-x-full md:translate-x-0',
          collapsed ? 'w-20 md:w-20 p-2' : 'w-64 md:w-64 p-6'
        )}
        aria-label="Sidebar navigation"
      >
        <div className="flex items-center justify-between mb-8">
          <span className={cn("font-bold text-primary transition-all flex items-center gap-2", collapsed ? 'text-2xl justify-center w-full' : 'text-2xl md:text-3xl')}>{collapsed ? <span>P</span> : <span>Politix</span>}</span>
          <button
            className="md:hidden p-2 rounded bg-secondary text-secondary-foreground"
            onClick={() => setOpen(false)}
            aria-label="Close sidebar"
          >
            <svg width="24" height="24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="feather feather-x"><line x1="18" y1="6" x2="6" y2="18" /><line x1="6" y1="6" x2="18" y2="18" /></svg>
          </button>
          {/* Collapse/Expand button for desktop */}
          <button
            className="hidden md:inline-flex p-2 rounded bg-secondary text-secondary-foreground ml-2"
            onClick={() => setCollapsed((c) => !c)}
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
              <button
                key={link.href}
                onClick={() => {
                  console.log('Sidebar link clicked:', link.href);
                  // Close mobile sidebar when link is clicked
                  setOpen(false);
                  // Use window.location for direct navigation
                  window.location.href = link.href;
                }}
                className={cn(
                  "flex items-center gap-3 rounded-lg px-3 py-2 text-lg font-medium text-foreground hover:bg-primary/10 transition-all duration-200 ease-in-out whitespace-nowrap group relative cursor-pointer w-full text-left",
                  collapsed && 'justify-center px-2 text-base',
                  isActive && 'bg-gradient-to-r from-primary/20 to-primary/10 text-primary shadow-md border border-primary/20'
                )}
                style={{ pointerEvents: 'auto', zIndex: 9999 }}
              >
                <span className={cn(
                  "flex items-center justify-center w-10 h-10 min-w-[40px] min-h-[40px] transition-transform duration-200 ease-in-out",
                  isActive && 'scale-110',
                  "group-hover:scale-105"
                )}>{link.icon}</span>
                {!collapsed && (
                  <span className={cn(
                    "truncate transition-all duration-200 ease-in-out",
                    isActive && 'font-semibold'
                  )}>{link.label}</span>
                )}
                {isActive && !collapsed && (
                  <div className="absolute -left-2 top-1/2 -translate-y-1/2 w-1 h-6 bg-primary rounded-r-full shadow-sm" />
                )}
              </button>
            );
          })}
          {/* Settings link above Profile */}
          <button
            onClick={() => {
              console.log('Settings link clicked');
              console.log('Attempting to navigate to /settings');
              // Close mobile sidebar when link is clicked
              setOpen(false);
              // Use window.location for direct navigation
              try {
                window.location.href = '/settings';
                console.log('Navigation command executed');
              } catch (error) {
                console.error('Navigation error:', error);
              }
            }}
            className={cn(
              "flex items-center gap-3 rounded-lg px-3 py-2 text-lg font-medium text-foreground hover:bg-primary/10 transition-all duration-200 ease-in-out whitespace-nowrap mb-2 group relative cursor-pointer w-full text-left",
              collapsed && 'justify-center px-2 text-base',
              pathname === '/settings' && 'bg-gradient-to-r from-primary/20 to-primary/10 text-primary shadow-md border border-primary/20'
            )}
            style={{ pointerEvents: 'auto', zIndex: 9999 }}
          >
            <span className={cn(
              "flex items-center justify-center w-10 h-10 min-w-[40px] min-h-[40px] transition-transform duration-200 ease-in-out",
              pathname === '/settings' && 'scale-110',
              "group-hover:scale-105"
            )}>
              <SettingsIcon size={20} />
            </span>
            {!collapsed && (
              <span className={cn(
                "truncate transition-all duration-200 ease-in-out",
                pathname === '/settings' && 'font-semibold'
              )}>Settings</span>
            )}
            {pathname === '/settings' && !collapsed && (
              <div className="absolute -left-2 top-1/2 -translate-y-1/2 w-1 h-6 bg-primary rounded-r-full shadow-sm" />
            )}
          </button>
        </nav>
        {/* Custom Profile Dropdown or Sign Up/In */}
        {isSignedIn ? (
          <CustomProfileDropdown collapsed={collapsed} />
        ) : (
          <button
            onClick={() => {
              console.log('Sign up button clicked, navigating to /welcome');
              console.log('Router object:', router);
              console.log('Current pathname:', pathname);
              
              try {
                router.push('/welcome');
                console.log('Router.push called successfully');
                
                // Fallback navigation after a short delay
                setTimeout(() => {
                  if (window.location.pathname !== '/welcome') {
                    console.log('Router.push failed, using window.location fallback');
                    window.location.href = '/welcome';
                  }
                }, 100);
              } catch (error) {
                console.error('Router.push error:', error);
                window.location.href = '/welcome';
              }
              
              setOpen(false);
            }}
            className={cn(
              "flex items-center gap-3 rounded px-3 py-2 text-lg font-medium text-foreground hover:bg-primary/10 transition-colors whitespace-nowrap mb-2",
              collapsed && 'justify-center px-2 text-base'
            )}
          >
            <span className="flex items-center justify-center w-10 h-10 min-w-[40px] min-h-[40px]">
              <LogIn size={20} />
            </span>
            {!collapsed && <span className="truncate">Sign Up</span>}
          </button>
        )}
      </aside>
      {/* Feedback Button absolutely at the bottom */}
      {!collapsed && (
        <button
          className="fixed left-0 bottom-0 w-64 md:w-64 p-4 bg-primary text-black font-medium flex items-center justify-center hover:bg-gray-200 transition z-50"
          style={{ borderTopLeftRadius: '1rem' }}
          onClick={() => {
            console.log('Feedback button clicked, opening modal');
            setFeedbackOpen(true);
          }}
        >
          <MessageCircle className="mr-2" size={20} />
          Submit Feedback
        </button>
      )}
      <FeedbackModal open={feedbackOpen} onClose={() => {
        console.log('Closing feedback modal');
        setFeedbackOpen(false);
      }} />
    </>
  );
} 