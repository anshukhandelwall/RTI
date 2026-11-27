import { NextRequest, NextResponse } from 'next/server';
import {
  SESSION_COOKIE_NAME,
  verifySessionToken,
  getDashboardPathForRole,
} from '@/lib/session';

const PROTECTED_PREFIXES = ['/citizen', '/officer', '/admin'];
const AUTH_PAGES = ['/login', '/register'];

export async function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const token = request.cookies.get(SESSION_COOKIE_NAME)?.value;
  const session = token ? await verifySessionToken(token) : null;

  const isProtected = PROTECTED_PREFIXES.some((prefix) =>
    pathname.startsWith(prefix)
  );
  const isAuthPage = AUTH_PAGES.some((page) => pathname.startsWith(page));

  if (isProtected) {
    if (!session) {
      const loginUrl = new URL('/login', request.url);
      loginUrl.searchParams.set('redirect', pathname);
      return NextResponse.redirect(loginUrl);
    }

    if (pathname.startsWith('/citizen') && session.role !== 'CITIZEN') {
      return NextResponse.redirect(
        new URL(getDashboardPathForRole(session.role), request.url)
      );
    }

    if (pathname.startsWith('/officer') && session.role !== 'OFFICER') {
      return NextResponse.redirect(
        new URL(getDashboardPathForRole(session.role), request.url)
      );
    }

    if (pathname.startsWith('/admin') && session.role !== 'SUPER_ADMIN') {
      return NextResponse.redirect(
        new URL(getDashboardPathForRole(session.role), request.url)
      );
    }
  }

  if (isAuthPage && session) {
    return NextResponse.redirect(
      new URL(getDashboardPathForRole(session.role), request.url)
    );
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    '/citizen/:path*',
    '/officer/:path*',
    '/admin/:path*',
    '/login',
    '/register',
  ],
};
