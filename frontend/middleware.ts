import { authMiddleware } from '@clerk/nextjs';

export default authMiddleware({
  publicRoutes: [
    '/',
    '/sign-in(.*)',
    '/sign-up(.*)',
    '/api/webhooks(.*)',
    '/api/news-cache(.*)',
    '/api/community(.*)',
    '/api/stats(.*)',
    '/api/news(.*)',
    '/api/stocks(.*)',
    '/api/test(.*)',
    '/api/debug(.*)',
    '/api/migrate(.*)'
  ]
});

export const config = {
  matcher: ['/((?!.*\\..*|_next).*)', '/', '/(api|trpc)(.*)'],
};
