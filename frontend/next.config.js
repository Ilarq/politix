/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  images: {
    remotePatterns: [
      {
        protocol: 'https',
        hostname: 'upload.wikimedia.org',
        pathname: '/wikipedia/commons/**',
      },
      {
        protocol: 'https',
        hostname: 'images.clerk.dev',
        pathname: '/**',
      },
      {
        protocol: 'https',
        hostname: 'img.clerk.com',
        pathname: '/**',
      }
    ],
  },
  env: {
    NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY: process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY,
    CLERK_SECRET_KEY: process.env.CLERK_SECRET_KEY,
    NEXT_PUBLIC_CLERK_SIGN_IN_URL: '/sign-in',
    NEXT_PUBLIC_CLERK_SIGN_UP_URL: '/sign-up',
    NEXT_PUBLIC_CLERK_AFTER_SIGN_IN_URL: '/',
    NEXT_PUBLIC_CLERK_AFTER_SIGN_UP_URL: '/',
  },
  async rewrites() {
    return [
      {
        source: '/api/debate/:path*',
        destination: 'http://localhost:3001/api/debate/:path*',
      },
      {
        source: '/api/discussions/user/:path*',
        destination: 'http://localhost:3001/api/discussions/:path*',
      },
      {
        source: '/api/community/:path*',
        destination: 'http://localhost:3001/api/community/:path*',
      },
      {
        source: '/api/stocks/:path*',
        destination: 'http://localhost:3001/api/stocks/:path*',
      },
      {
        source: '/api/news/:path*',
        destination: 'http://localhost:3001/api/news/:path*',
      },
      {
        source: '/api/vote/:path*',
        destination: 'http://localhost:3001/api/vote/:path*',
      },
      {
        source: '/api/comments/:path*',
        destination: 'http://localhost:3001/api/comments/:path*',
      },
      {
        source: '/api/users/:path*',
        destination: 'http://localhost:3001/api/users/:path*',
      },
      {
        source: '/api/stats/:path*',
        destination: 'http://localhost:3001/api/stats/:path*',
      },
      {
        source: '/api/search/:path*',
        destination: 'http://localhost:3001/api/search/:path*',
      },
      {
        source: '/api/posts/:path*',
        destination: 'http://localhost:3001/api/posts/:path*',
      },
      {
        source: '/api/report/:path*',
        destination: 'http://localhost:3001/api/report/:path*',
      },
    ];
  },
}

module.exports = nextConfig 