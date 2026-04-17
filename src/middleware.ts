import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';

export function middleware(request: NextRequest) {
  const authCookie = request.cookies.get('admin_session');
  const isLoginPage = request.nextUrl.pathname === '/login';
  const isAdminPage = request.nextUrl.pathname.startsWith('/admin');

  // ถ้าจะเข้าหน้า Admin แต่ไม่มี Cookie ให้เด้งไปหน้า Login
  if (isAdminPage && !authCookie) {
    return NextResponse.redirect(new URL('/login', request.url));
  }

  // ถ้า Login อยู่แล้วแต่อยากเข้าหน้า Login อีก ให้เด้งไปหน้า Admin
  if (isLoginPage && authCookie) {
    return NextResponse.redirect(new URL('/admin/tasks', request.url));
  }

  return NextResponse.next();
}

export const config = {
  matcher: ['/admin/:path*', '/login'],
};