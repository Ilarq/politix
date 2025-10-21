import { authMiddleware } from '@clerk/nextjs';

export default authMiddleware({
  publicRoutes: [
    '/welcome',
    '/sign-in(.*)',
    '/sign-up(.*)',
    '/sso-callback(.*)',
    '/user-profile(.*)',
    '/account-settings(.*)',
    '/stocks(.*)',
    '/discussions(.*)',
    '/presidents(.*)',
    '/debate(.*)',
    '/api/webhooks(.*)',
    '/api/news-cache(.*)',
    '/api/community(.*)',
    '/api/stats(.*)',
    '/api/news(.*)',
    '/api/search(.*)',
    '/api/stocks(.*)',
    '/api/test(.*)',
    '/api/debug-discussion-votes-table(.*)',
    '/api/migrate(.*)',
    '/api/user-preferences(.*)',
    '/api/user-sessions(.*)',
    '/api/vote(.*)',
    '/api/comments(.*)',
    '/api/comment-votes(.*)',
    '/api/posts(.*)',
    '/api/test-simple-vote(.*)',
    '/api/test-comment-vote-direct(.*)',
    '/api/test-db-direct(.*)',
    '/api/test-schema(.*)',
    '/api/test-service-key(.*)',
    '/api/test-rls(.*)',
    '/api/test-current-state(.*)',
    '/api/test-comment-vote-new(.*)',
    '/api/create-discussion-votes-table(.*)',
    '/api/fix-articles-schema(.*)',
    '/api/debug-discussion-votes-table(.*)',
    '/api/discussions(.*)',
    '/offline-test(.*)'
  ],
  afterAuth(auth, req) {
    // If user is not signed in and trying to access protected routes, redirect to welcome
    if (!auth.userId && !req.nextUrl.pathname.startsWith('/welcome') && 
        !req.nextUrl.pathname.startsWith('/sign-in') && 
        !req.nextUrl.pathname.startsWith('/sign-up') &&
        !req.nextUrl.pathname.startsWith('/api/') &&
        !req.nextUrl.pathname.startsWith('/sso-callback') &&
        !req.nextUrl.pathname.startsWith('/user-profile') &&
        !req.nextUrl.pathname.startsWith('/account-settings') &&
        !req.nextUrl.pathname.startsWith('/stocks') &&
        !req.nextUrl.pathname.startsWith('/discussions') &&
        !req.nextUrl.pathname.startsWith('/presidents') &&
        !req.nextUrl.pathname.startsWith('/debate') &&
        !req.nextUrl.pathname.startsWith('/offline-test') &&
        req.nextUrl.pathname !== '/settings' &&
        req.nextUrl.pathname !== '/') {
      return Response.redirect(new URL('/welcome', req.url));
    }
    
    // Special case: redirect root path to welcome if not authenticated
    if (!auth.userId && req.nextUrl.pathname === '/') {
      return Response.redirect(new URL('/welcome', req.url));
    }
  }
});

export const config = {
  matcher: [
    // Skip Next.js internals and all static files, unless found in search params
    '/((?!_next|[^?]*\\.(?:html?|css|js(?!on)|jpe?g|webp|png|gif|svg|ttf|woff2?|ico|csv|docx?|xlsx?|zip|webmanifest)).*)',
    // Always run for API routes
    '/(api|trpc)(.*)'
  ]
};
