'use client'

import React from 'react'

interface ErrorBoundaryState {
  hasError: boolean
  error?: Error
  errorInfo?: React.ErrorInfo
}

interface ErrorBoundaryProps {
  children: React.ReactNode
  fallback?: React.ComponentType<{ error: Error; errorInfo: React.ErrorInfo }>
}

export class ErrorBoundary extends React.Component<ErrorBoundaryProps, ErrorBoundaryState> {
  constructor(props: ErrorBoundaryProps) {
    super(props)
    this.state = { hasError: false }
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return { hasError: true, error }
  }

  componentDidCatch(error: Error, errorInfo: React.ErrorInfo) {
    console.error('ErrorBoundary caught an error:', error, errorInfo)
    
    // Check if this is React error #31 (Objects are not valid as a React child)
    if (error.message.includes('Objects are not valid as a React child') || 
        error.message.includes('Minified React error #31')) {
      console.error('React Error #31 detected - Object rendering issue:', {
        error: error.message,
        stack: error.stack,
        componentStack: errorInfo?.componentStack || 'No component stack available'
      })
    }
    
    this.setState({ error, errorInfo })
  }

  render() {
    if (this.state.hasError) {
      if (this.props.fallback) {
        const FallbackComponent = this.props.fallback
        return <FallbackComponent error={this.state.error!} errorInfo={this.state.errorInfo!} />
      }

      return (
        <div className="p-4 border border-red-200 bg-red-50 rounded-lg">
          <h2 className="text-lg font-semibold text-red-800 mb-2">Something went wrong</h2>
          <details className="text-sm text-red-700">
            <summary className="cursor-pointer font-medium">Error details</summary>
            <pre className="mt-2 p-2 bg-red-100 rounded text-xs overflow-auto">
              {this.state.error?.message}
              {this.state.errorInfo?.componentStack || 'No component stack available'}
            </pre>
          </details>
        </div>
      )
    }

    return this.props.children
  }
}

// Default fallback component for React error #31
export function ReactError31Fallback({ error, errorInfo }: { error: Error; errorInfo: React.ErrorInfo }) {
  return (
    <div className="p-4 border border-orange-200 bg-orange-50 rounded-lg">
      <h2 className="text-lg font-semibold text-orange-800 mb-2">Rendering Error Detected</h2>
      <p className="text-sm text-orange-700 mb-2">
        An object was rendered directly in JSX. This usually happens when trying to render 
        an object instead of a string or number.
      </p>
      <details className="text-sm text-orange-700">
        <summary className="cursor-pointer font-medium">Technical details</summary>
        <pre className="mt-2 p-2 bg-orange-100 rounded text-xs overflow-auto">
          {error.message}
          {errorInfo?.componentStack || 'No component stack available'}
        </pre>
      </details>
    </div>
  )
}
