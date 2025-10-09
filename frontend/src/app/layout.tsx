import { Inter } from 'next/font/google'
import './globals.css'
import { ThemeProvider } from '@/components/theme-provider'
import { Toaster } from 'react-hot-toast'
import { Sidebar } from '@/components/layout/sidebar'
import { DebateProvider } from '@/contexts/debate-context'
import { Analytics } from '@vercel/analytics/next'
import { FontSizeProvider } from '@/components/font-size-provider'
import { ClerkModalFix } from '@/components/accessibility/clerk-modal-fix'
import { AriaViolationPreventer } from '@/components/accessibility/aria-violation-preventer'
import { AriaBlocker } from '@/components/accessibility/aria-blocker'
import { AriaEliminator } from '@/components/accessibility/aria-eliminator'
import { ClerkWrapper } from '@/components/auth/clerk-wrapper'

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
    <ClerkWrapper>
      <html lang="en" suppressHydrationWarning>
        <head>
          {/* Removed problematic script that was causing hydration issues */}
          {/* CSP is handled via HTTP headers in next.config.js for better security */}
        </head>
        <body className={inter.className}>
          <ThemeProvider
            attribute="class"
            defaultTheme="light"
            enableSystem={false}
            disableTransitionOnChange
          >
                <DebateProvider>
                  <FontSizeProvider>
                    <ClerkModalFix />
                    <AriaViolationPreventer />
                    <AriaBlocker />
                    <AriaEliminator />
                    <Toaster position="bottom-right" />
                    <div className="flex flex-col h-screen">
                      <main className="flex-1 flex">
                        <Sidebar />
                        <div className="flex-1 h-screen overflow-y-auto">
                          {children}
                        </div>
                      </main>
                    </div>
                  </FontSizeProvider>
                  <Analytics />
                </DebateProvider>
          </ThemeProvider>
        </body>
      </html>
    </ClerkWrapper>
  )
} 