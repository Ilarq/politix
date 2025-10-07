import { ClerkProvider } from '@clerk/nextjs'
import { Inter } from 'next/font/google'
import './globals.css'
import { ThemeProvider } from '@/components/theme-provider'
import { Toaster } from 'react-hot-toast'
import { Sidebar } from '@/components/layout/sidebar'
import { DebateProvider } from '@/contexts/debate-context'
import { Analytics } from '@vercel/analytics/next'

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
    <ClerkProvider
      publishableKey={process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY}
      signInUrl="https://debatepolitix.com/sign-in"
      signUpUrl="https://debatepolitix.com/sign-up"
      afterSignInUrl="https://debatepolitix.com/"
      afterSignUpUrl="https://debatepolitix.com/"
    >
      <html lang="en" suppressHydrationWarning>
        <head>
          <script
            dangerouslySetInnerHTML={{
              __html: `
                (function() {
                  try {
                    const savedFontSize = localStorage.getItem('politix-font-size') || 'medium';
                    const root = document.documentElement;
                    
                    // Force light theme
                    root.classList.remove('dark');
                    root.setAttribute('data-theme', 'light');
                    
                    // Apply font size
                    root.className = root.className.replace(/font-\\w+/g, '');
                    root.classList.add('font-' + savedFontSize);
                  } catch (e) {
                    console.log('Font size initialization failed:', e);
                  }
                })();
              `,
            }}
          />
        </head>
        <body className={inter.className}>
          <ThemeProvider
            attribute="class"
            defaultTheme="system"
            enableSystem
            disableTransitionOnChange
          >
            <DebateProvider>
              <Toaster position="bottom-right" />
              <div className="flex flex-col h-screen">
                <main className="flex-1 flex">
                  <Sidebar />
                  <div className="flex-1 h-screen overflow-y-auto">
                    {children}
                  </div>
                </main>
              </div>
              <Analytics />
            </DebateProvider>
          </ThemeProvider>
        </body>
      </html>
    </ClerkProvider>
  )
} 