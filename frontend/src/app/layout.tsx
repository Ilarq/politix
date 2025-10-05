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
}

export const viewport = {
  width: 'device-width',
  initialScale: 1,
  maximumScale: 1,
  userScalable: false,
}

export default function RootLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <ClerkProvider>
      <html lang="en" suppressHydrationWarning>
        <head>
          <meta name="apple-mobile-web-app-capable" content="yes" />
          <meta name="apple-mobile-web-app-status-bar-style" content="default" />
          <meta name="format-detection" content="telephone=no" />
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
                    
                    // Safari iOS viewport fix
                    if (window.navigator.userAgent.includes('Safari') && !window.navigator.userAgent.includes('Chrome')) {
                      const setViewportHeight = () => {
                        const vh = window.innerHeight * 0.01;
                        document.documentElement.style.setProperty('--vh', vh + 'px');
                      };
                      setViewportHeight();
                      window.addEventListener('resize', setViewportHeight);
                      window.addEventListener('orientationchange', setViewportHeight);
                    }
                  } catch (e) {
                    console.log('Font size initialization failed:', e);
                  }
                })();
              `,
            }}
          />
        </head>
        <body className={`${inter.className} min-h-screen mobile-full-height`}>
          <ThemeProvider
            attribute="class"
            defaultTheme="system"
            enableSystem
            disableTransitionOnChange
          >
            <DebateProvider>
              <Toaster position="bottom-right" />
              <div className="flex flex-col mobile-full-height w-full">
                <main className="flex-1 flex w-full mobile-full-height">
                  <Sidebar />
                  <div className="flex-1 mobile-full-height overflow-y-auto w-full bg-background">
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