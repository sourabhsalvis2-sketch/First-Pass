import { NextResponse } from 'next/server';

// Fast first gate. The real check runs on the server in requireStaff() and requireAdmin().
export function middleware(req) {
  const { pathname, searchParams, search } = req.nextUrl;
  const signedIn = Boolean(req.cookies.get('adm'));
  // Sign-in and password recovery are open to everyone; every other admin page needs the cookie.
  if (pathname === '/admin/login' || pathname === '/admin/recover') return NextResponse.next();
  // The scoring page sends goals here in the background, so it gets an answer it can read, not a page.
  if (pathname === '/admin/score') {
    return signedIn ? NextResponse.next() : NextResponse.json({ ok: false, code: 'signed-out' }, { status: 401 });
  }
  if (!signedIn) {
    const url = new URL('/admin/login', req.url);
    if (pathname !== '/admin') url.searchParams.set('next', pathname + search);
    return NextResponse.redirect(url);
  }
  const res = NextResponse.next();
  // Opening a tournament keeps it picked on the other admin pages for the rest of the day.
  // Links with ?t= have prefetch off, or only showing them would already pick one.
  const t = searchParams.get('t');
  if (t && /^[\w-]{1,64}$/.test(t)) res.cookies.set('adm_t', t, { path: '/admin', httpOnly: true, sameSite: 'strict', maxAge: 16 * 60 * 60 });
  return res;
}

export const config = { matcher: ['/admin/:path*'] };
