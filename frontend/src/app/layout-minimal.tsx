import { Inter } from 'next/font/google'
import './globals.css'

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
        {/* Minimal head for testing */}
      </head>
      <body className={inter.className}>
        <div className="min-h-screen flex items-center justify-center">
          <div className="text-center">
            <h1 className="text-2xl font-bold mb-4">Politix</h1>
            <p className="text-gray-600">Loading...</p>
            {children}
          </div>
        </div>
      </body>
    </html>
  )
}
