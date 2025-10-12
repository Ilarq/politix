'use client'

import React, { Component, ReactNode } from 'react'

interface Props {
  children: ReactNode
}

interface State {
  hasError: boolean
  errorType: 'network' | 'unknown'
}

export class ClerkErrorBoundary extends Component<Props, State> {
  constructor(props: Props) {
    super(props)
    this.state = { hasError: false, errorType: 'unknown' }
  }

  static getDerivedStateFromError(error: Error): State {
    // Check if it's a network-related error
    const isNetworkError = 
      error.message.includes('Failed to load Clerk') ||
      error.message.includes('ERR_CONNECTION_RESET') ||
      error.message.includes('ERR_NETWORK') ||
      error.message.includes('ERR_INTERNET_DISCONNECTED') ||
      error.message.includes('ERR_CONNECTION_REFUSED') ||
      error.message.includes('React error #31') ||
      error.message.includes('Objects are not valid as a React child')

    return {
      hasError: true,
      errorType: isNetworkError ? 'network' : 'unknown'
    }
  }

  componentDidCatch(error: Error, errorInfo: React.ErrorInfo) {
    console.error('Clerk Error Boundary caught an error:', error, errorInfo)
    
    // Log component stack safely
    if (errorInfo?.componentStack) {
      console.error('Component stack:', errorInfo.componentStack)
    }
    
    // Log to analytics if available
    if (typeof window !== 'undefined' && (window as any).gtag) {
      (window as any).gtag('event', 'clerk_error', {
        error_message: error.message,
        error_type: this.state.errorType
      })
    }
  }

  render() {
    if (this.state.hasError) {
      return <ClerkErrorFallback errorType={this.state.errorType} />
    }

    return this.props.children
  }
}

function ClerkErrorFallback({ errorType }: { errorType: 'network' | 'unknown' }) {
  const handleRetry = () => {
    window.location.reload()
  }

  const handleContinueOffline = () => {
    // NO OFFLINE MODE - Server-side only
    window.location.reload()
  }

  if (errorType === 'network') {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50 dark:bg-gray-900">
        <div className="max-w-md w-full bg-white dark:bg-gray-800 shadow-lg rounded-lg p-6">
          <div className="text-center">
            <div className="mx-auto flex items-center justify-center h-12 w-12 rounded-full bg-yellow-100 dark:bg-yellow-900">
              <svg className="h-6 w-6 text-yellow-600 dark:text-yellow-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-2.5L13.732 4c-.77-.833-1.964-.833-2.732 0L3.732 16.5c-.77.833.192 2.5 1.732 2.5z" />
              </svg>
            </div>
            <h3 className="mt-2 text-sm font-medium text-gray-900 dark:text-white">
              Network Connection Issue
            </h3>
            <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">
              Your network appears to be blocking external authentication services. 
              This is common on corporate or restricted networks.
            </p>
            <div className="mt-6 space-y-3">
              <button
                onClick={handleRetry}
                className="w-full flex justify-center py-2 px-4 border border-transparent rounded-md shadow-sm text-sm font-medium text-white bg-blue-600 hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500"
              >
                Try Again
              </button>
              <button
                onClick={handleContinueOffline}
                className="w-full flex justify-center py-2 px-4 border border-gray-300 dark:border-gray-600 rounded-md shadow-sm text-sm font-medium text-gray-700 dark:text-gray-300 bg-white dark:bg-gray-700 hover:bg-gray-50 dark:hover:bg-gray-600 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500"
              >
                Continue Offline
              </button>
            </div>
            <div className="mt-4 text-xs text-gray-400 dark:text-gray-500">
              <p>Offline mode allows you to browse and vote anonymously.</p>
            </div>
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-gray-50 dark:bg-gray-900">
      <div className="max-w-md w-full bg-white dark:bg-gray-800 shadow-lg rounded-lg p-6">
        <div className="text-center">
          <div className="mx-auto flex items-center justify-center h-12 w-12 rounded-full bg-red-100 dark:bg-red-900">
            <svg className="h-6 w-6 text-red-600 dark:text-red-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
          </div>
          <h3 className="mt-2 text-sm font-medium text-gray-900 dark:text-white">
            Authentication Error
          </h3>
          <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">
            There was an unexpected error with the authentication system.
          </p>
          <div className="mt-6">
            <button
              onClick={handleRetry}
              className="w-full flex justify-center py-2 px-4 border border-transparent rounded-md shadow-sm text-sm font-medium text-white bg-blue-600 hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500"
            >
              Try Again
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}
