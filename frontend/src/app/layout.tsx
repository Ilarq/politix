import { Inter } from 'next/font/google'
import './globals.css'
import { ThemeProvider } from '@/components/theme-provider'
import { Toaster } from 'react-hot-toast'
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
import { XPProvider } from '@/contexts/xp-context'
import { ErrorBoundary, ReactError31Fallback } from '@/components/error-boundary'
import { VotingSyncProvider } from '@/contexts/voting-sync-context'
import { AppHydrationFallback } from '@/components/layout/app-hydration-fallback'
import { NavigationProgressBar } from '@/components/ui/navigation-progress'

const inter = Inter({ subsets: ['latin'] })

export const metadata = {
  title: 'Politix',
  description: 'Discuss, vote, and track presidential approval ratings in real-time',
  icons: {
    icon: '/favicon2.png',
    shortcut: '/favicon2.png',
    apple: '/favicon2.png',
  },
}

export const viewport = {
  width: 'device-width',
  initialScale: 1,
  maximumScale: 5,
  viewportFit: 'cover', // Enable safe area insets for iOS devices with notches
}

export default function RootLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=5, viewport-fit=cover" />
        {/* Removed problematic script that was causing hydration issues */}
        {/* CSP is handled via HTTP headers in next.config.js for better security */}
      </head>
      <body className={inter.className}>
        <ClientOnly fallback={<AppHydrationFallback />}>
          <ClerkWrapper>
            <XPProvider>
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
                        <NavigationProgressBar />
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
            </XPProvider>
          </ClerkWrapper>
        </ClientOnly>
      </body>
    </html>
  )
} 