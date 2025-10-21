import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';

// Simple middleware that does NOTHING - no auth checks, no redirects
export function middleware(request: NextRequest) {
  // Just pass through - no authentication, no redirects, no blocking
  return NextResponse.next();
}

export const config = {
  matcher: [
    // Skip Next.js internals and all static files, unless found in search params
    '/((?!_next|[^?]*\\.(?:html?|css|js(?!on)|jpe?g|webp|png|gif|svg|ttf|woff2?|ico|csv|docx?|xlsx?|zip|webmanifest)).*)',
    // Always run for API routes
    '/(api|trpc)(.*)'
  ]
};
