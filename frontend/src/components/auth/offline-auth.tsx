'use client'

import React, { useState, useEffect } from 'react'
import { useUserPreferences } from '@/hooks/use-user-preferences'

interface OfflineAuthProps {
  children: React.ReactNode
}

export function OfflineAuth({ children }: OfflineAuthProps) {
  const { sessionId, offlineMode } = useUserPreferences()
  const [isClient, setIsClient] = useState(false)

  useEffect(() => {
    setIsClient(true)
  }, [])

  if (!isClient) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600"></div>
      </div>
    )
  }

  // In offline mode, we provide a mock user context
  if (offlineMode) {
    return (
      <OfflineUserProvider sessionId={sessionId}>
        {children}
      </OfflineUserProvider>
    )
  }

  return <>{children}</>
}

// Mock user context for offline mode
interface OfflineUserContextType {
  isSignedIn: boolean
  userId: string | null
  user: {
    id: string
    firstName: string | null
    lastName: string | null
    emailAddresses: Array<{ emailAddress: string }>
  } | null
}

const OfflineUserContext = React.createContext<OfflineUserContextType>({
  isSignedIn: false,
  userId: null,
  user: null
})

function OfflineUserProvider({ children, sessionId }: { children: React.ReactNode, sessionId: string | null }) {
  const [user, setUser] = useState<OfflineUserContextType['user']>(null)

  useEffect(() => {
    if (sessionId) {
      // Create a mock user for offline mode
      setUser({
        id: `offline-${sessionId}`,
        firstName: 'Anonymous',
        lastName: 'User',
        emailAddresses: [{ emailAddress: 'anonymous@politix.local' }]
      })
    }
  }, [sessionId])

  const contextValue: OfflineUserContextType = {
    isSignedIn: !!user,
    userId: user?.id || null,
    user
  }

  return (
    <OfflineUserContext.Provider value={contextValue}>
      {children}
    </OfflineUserContext.Provider>
  )
}

// Hook to use offline user context
export function useOfflineUser() {
  const context = React.useContext(OfflineUserContext)
  if (!context) {
    throw new Error('useOfflineUser must be used within OfflineUserProvider')
  }
  return context
}
