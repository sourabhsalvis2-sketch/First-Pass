import { NextResponse } from 'next/server';

// Fast first gate. The real check runs on the server in requireAdmin().
export function middleware(req) {
  const { pathname } = req.nextUrl;
  // Sign-in and password recovery are open to everyone; every other admin page needs the cookie.
  if (pathname === '/admin/login' || pathname === '/admin/recover') return NextResponse.next();
  if (!req.cookies.get('adm')) {
    return NextResponse.redirect(new URL('/admin/login', req.url));
  }
  return NextResponse.next();
}

export const config = { matcher: ['/admin/:path*'] };
