import { Inter } from 'next/font/google'
import './globals.css'
import { ThemeProvider } from '@/components/theme-provider'
import { Toaster } from 'react-hot-toast'
import { Sidebar } from '@/components/layout/sidebar'
import { DebateProvider } from '@/contexts/debate-context'
import { VotingProvider } from '@/contexts/voting-context'
import { Analytics } from '@vercel/analytics/next'
import { FontSizeProvider } from '@/components/font-size-provider'
// Temporarily removed accessibility components to fix hydration errors
// import { ClerkModalFix } from '@/components/accessibility/clerk-modal-fix'
// import { AriaViolationPreventer } from '@/components/accessibility/aria-violation-preventer'
// import { AriaBlocker } from '@/components/accessibility/aria-blocker'
// import { AriaEliminator } from '@/components/accessibility/aria-eliminator'
import { ClerkWrapper } from '@/components/auth/clerk-wrapper'
import { ClientOnly } from '@/components/client-only'
import { ConditionalLayout } from '@/components/layout/conditional-layout'
import { ErrorBoundary, ReactError31Fallback } from '@/components/error-boundary'
import { NavigationLoader } from '@/components/ui/navigation-loader'
import { VotingSyncProvider } from '@/contexts/voting-sync-context'

const inter = Inter({ subsets: ['latin'] })

export const metadata = {
  title: 'Politix - Political Engagement Platform',
  description: 'Discuss, vote, and track presidential approval ratings in real-time',
  icons: {
    icon: '/favicon2.png',
    shortcut: '/favicon2.png',
    apple: '/favicon2.png',
  },
}

export default function RootLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        {/* Removed problematic script that was causing hydration issues */}
        {/* CSP is handled via HTTP headers in next.config.js for better security */}
      </head>
      <body className={inter.className}>
        <ClientOnly fallback={
          <div className="min-h-screen flex items-center justify-center bg-gray-50">
            <div className="text-center">
              <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto mb-4"></div>
              <p className="text-gray-600">Loading Politix...</p>
            </div>
          </div>
        }>
          <ClerkWrapper>
            <ThemeProvider
              attribute="class"
              defaultTheme="light"
              enableSystem={false}
              disableTransitionOnChange
            >
              <DebateProvider>
                <VotingProvider>
                  <VotingSyncProvider>
                    <FontSizeProvider>
                      <Toaster position="bottom-right" />
                      <ConditionalLayout>
                        <ErrorBoundary fallback={ReactError31Fallback}>
                          {children}
                        </ErrorBoundary>
                      </ConditionalLayout>
                    </FontSizeProvider>
                    <Analytics />
                  </VotingSyncProvider>
                </VotingProvider>
              </DebateProvider>
            </ThemeProvider>
            <NavigationLoader />
          </ClerkWrapper>
        </ClientOnly>
      </body>
    </html>
  )
} 