import { NextResponse } from 'next/server';
import type { NextRequest, NextFetchEvent } from 'next/server';
import { authMiddleware } from '@clerk/nextjs';

const isProduction =
  process.env.NODE_ENV === 'production' ||
  process.env.VERCEL_ENV === 'production';

/**
 * Block migration / seed / debug / test-only API routes in production.
 * They remain available in development for local fixes.
 */
function blockDangerousApiInProduction(req: NextRequest): NextResponse | null {
  if (!isProduction) return null;
  const pathname = req.nextUrl.pathname;
  if (!pathname.startsWith('/api/')) return null;

  const blockedPrefixes = [
    '/api/test',
    '/api/migrate',
    '/api/debug',
    '/api/seed-',
    '/api/fix-',
    '/api/check-user',
    '/api/create-discussion-votes-table',
    '/api/offline-test',
  ];

  if (blockedPrefixes.some((p) => pathname.startsWith(p))) {
    return NextResponse.json({ error: 'Not found' }, { status: 404 });
  }

  if (pathname.startsWith('/offline-test')) {
    return NextResponse.json({ error: 'Not found' }, { status: 404 });
  }

  return null;
}

const clerk = authMiddleware({
  publicRoutes: [
    '/',
    '/welcome',
    '/sign-in(.*)',
    '/sign-up(.*)',
    '/sso-callback(.*)',
    '/user-profile(.*)',
    '/account-settings(.*)',
    '/settings(.*)',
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
    '/api/discussions(.*)',
    '/api/debate(.*)',
    '/api/user-reply-votes(.*)',
    '/api/xp(.*)',
    '/offline-test(.*)',
  ],
  // Do not ignore /debate — Clerk must run there so session cookies stay aligned with API routes
  // that call auth() (e.g. POST /api/debate/arguments).
  ignoredRoutes: ['/stocks(.*)', '/discussions(.*)', '/presidents(.*)', '/settings(.*)'],
  afterAuth() {
    // Public browsing; no forced redirect
  },
});

export default function middleware(req: NextRequest, event: NextFetchEvent) {
  const blocked = blockDangerousApiInProduction(req);
  if (blocked) return blocked;
  return clerk(req, event);
}

export const config = {
  matcher: [
    '/((?!_next|[^?]*\\.(?:html?|css|js(?!on)|jpe?g|webp|png|gif|svg|ttf|woff2?|ico|csv|docx?|xlsx?|zip|webmanifest)).*)',
    '/(api|trpc)(.*)',
  ],
};
