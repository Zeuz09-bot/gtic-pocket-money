import { withAuth } from 'next-auth/middleware';
import { NextResponse } from 'next/server';

export default withAuth(
  function middleware(req) {
    const { pathname } = req.nextUrl;
    const token = req.nextauth.token;

    // Extra safety: never run auth middleware logic on login or api/auth paths
    if (pathname.startsWith('/login') || pathname.startsWith('/api/auth')) {
      return NextResponse.next();
    }

    // Admin attempting to access staff dashboard — redirect to admin panel
    if (token?.role === 'admin' && pathname === '/') {
      return NextResponse.redirect(new URL('/admin/approvals', req.url));
    }

    // Non-admin attempting to access admin routes — redirect to dashboard
    if (pathname.startsWith('/admin') && token?.role !== 'admin') {
      return NextResponse.redirect(new URL('/', req.url));
    }

    return NextResponse.next();
  },
  {
    callbacks: {
      // authorized() is called before middleware(); returning false redirects to pages.signIn (/login)
      authorized({ req, token }) {
        const { pathname } = req.nextUrl;
        // Do not require token for login or auth routes
        if (pathname.startsWith('/login') || pathname.startsWith('/api/auth')) {
          return true;
        }
        return !!token;
      },
    },
  }
);

export const config = {
  matcher: [
    '/((?!login|api/auth|_next/static|_next/image|favicon.ico).*)',
  ],
};