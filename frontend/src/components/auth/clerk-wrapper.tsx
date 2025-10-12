'use client'

import React from 'react'
import { ClerkProvider } from '@clerk/nextjs'
import { ClerkErrorBoundary } from './clerk-error-boundary'

interface ClerkWrapperProps {
  children: React.ReactNode
}

export function ClerkWrapper({ children }: ClerkWrapperProps) {
  // Check if Clerk keys are available
  const publishableKey = process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY;
  const domain = process.env.NEXT_PUBLIC_CLERK_DOMAIN;
  
  console.log('ClerkWrapper - Environment check:', {
    publishableKey,
    domain,
    isDisabled: publishableKey === 'disabled',
    isEmpty: !publishableKey
  });
  
  // If no Clerk keys are available or disabled, render children without authentication
  if (!publishableKey || publishableKey === 'disabled') {
    console.warn('Clerk keys not configured for development. Running without authentication.');
    return <>{children}</>;
  }

  // NO LOCAL STATE - Server-side only
  if (false) {
    return (
      <div className="min-h-screen">
        <div className="bg-yellow-50 dark:bg-yellow-900/20 border-b border-yellow-200 dark:border-yellow-800 px-4 py-2">
          <div className="max-w-7xl mx-auto flex items-center justify-between">
            <div className="flex items-center">
              <svg className="h-5 w-5 text-yellow-400 mr-2" fill="currentColor" viewBox="0 0 20 20">
                <path fillRule="evenodd" d="M8.257 3.099c.765-1.36 2.722-1.36 3.486 0l5.58 9.92c.75 1.334-.213 2.98-1.742 2.98H4.42c-1.53 0-2.493-1.646-1.743-2.98l5.58-9.92zM11 13a1 1 0 11-2 0 1 1 0 012 0zm-1-8a1 1 0 00-1 1v3a1 1 0 002 0V6a1 1 0 00-1-1z" clipRule="evenodd" />
              </svg>
              <span className="text-sm text-yellow-800 dark:text-yellow-200">
                Offline mode: You're browsing anonymously
              </span>
            </div>
            {/* NO OFFLINE MODE - Server-side only */}
          </div>
        </div>
        {children}
      </div>
    )
  }

  // Normal Clerk provider with error boundary
  return (
    <ClerkErrorBoundary>
      <ClerkProvider
        publishableKey={process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY}
        signInUrl="/sign-in"
        signUpUrl="/sign-up"
        afterSignInUrl="/"
        afterSignUpUrl="/"
        // Add retry configuration for network issues
        appearance={{
          elements: {
            rootBox: "w-full",
            card: "w-full"
          }
        }}
        // Configure Clerk to handle network failures gracefully
        isSatellite={false}
        domain={process.env.NEXT_PUBLIC_CLERK_DOMAIN}
      >
        {children}
      </ClerkProvider>
    </ClerkErrorBoundary>
  )
}
