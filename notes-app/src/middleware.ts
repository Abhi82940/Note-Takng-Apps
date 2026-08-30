import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';

export function middleware(request: NextRequest) {
  const token = request.cookies.get('token')?.value;
  const isAuthPage = request.nextUrl.pathname.startsWith('/login') || request.nextUrl.pathname.startsWith('/register');
  const isSharePage = request.nextUrl.pathname.startsWith('/share/');
  const isApiRoute = request.nextUrl.pathname.startsWith('/api/');
  const isNotesPage = request.nextUrl.pathname.startsWith('/notes');

  if (isSharePage || isApiRoute) {
    return NextResponse.next();
  }

  if (!token && isNotesPage) {
    return NextResponse.redirect(new URL('/login', request.url));
  }

  if (token && isAuthPage) {
    return NextResponse.redirect(new URL('/notes', request.url));
  }
  
  if (request.nextUrl.pathname === '/') {
    return NextResponse.redirect(new URL(token ? '/notes' : '/login', request.url));
  }

  return NextResponse.next();
}

export const config = {
  matcher: ['/((?!_next/static|_next/image|favicon.ico).*)'],
};
