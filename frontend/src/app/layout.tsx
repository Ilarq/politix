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
  viewportFit: 'cover',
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
                    
                    // AGGRESSIVE Safari iOS viewport fix
                    const isSafari = /^((?!chrome|android).)*safari/i.test(navigator.userAgent);
                    const isIOS = /iPad|iPhone|iPod/.test(navigator.userAgent);
                    
                    if (isSafari || isIOS) {
                      const setViewportHeight = () => {
                        const vh = window.innerHeight * 0.01;
                        document.documentElement.style.setProperty('--vh', vh + 'px');
                        
                        // Force all elements to full height
                        document.documentElement.style.height = window.innerHeight + 'px';
                        document.body.style.height = window.innerHeight + 'px';
                        
                        // Force fixed positioning
                        document.documentElement.style.position = 'fixed';
                        document.documentElement.style.top = '0';
                        document.documentElement.style.left = '0';
                        document.documentElement.style.right = '0';
                        document.documentElement.style.bottom = '0';
                        
                        document.body.style.position = 'fixed';
                        document.body.style.top = '0';
                        document.body.style.left = '0';
                        document.body.style.right = '0';
                        document.body.style.bottom = '0';
                      };
                      
                      setViewportHeight();
                      window.addEventListener('resize', setViewportHeight);
                      window.addEventListener('orientationchange', setViewportHeight);
                      window.addEventListener('scroll', setViewportHeight);
                      
                      // Additional Safari-specific fixes
                      if (isIOS) {
                        // Prevent bounce scrolling
                        document.body.style.overscrollBehavior = 'none';
                        document.documentElement.style.overscrollBehavior = 'none';
                        
                        // Force viewport meta tag
                        let viewport = document.querySelector('meta[name="viewport"]');
                        if (!viewport) {
                          viewport = document.createElement('meta');
                          viewport.name = 'viewport';
                          document.head.appendChild(viewport);
                        }
                        viewport.content = 'width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no, viewport-fit=cover';
                      }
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
              <div className="flex flex-col mobile-full-height w-full fixed top-0 left-0 right-0 bottom-0">
                <main className="flex-1 flex w-full mobile-full-height fixed top-0 left-0 right-0 bottom-0">
                  <Sidebar />
                  <div className="flex-1 mobile-full-height overflow-y-auto w-full bg-background fixed top-0 left-0 right-0 bottom-0">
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