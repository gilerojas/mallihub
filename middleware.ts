import { NextResponse } from 'next/server'
import type { NextRequest } from 'next/server'

function withSecurityHeaders(response: NextResponse) {
  response.headers.set('X-Frame-Options', 'DENY')
  response.headers.set('Referrer-Policy', 'strict-origin-when-cross-origin')
  response.headers.set('X-Content-Type-Options', 'nosniff')
  response.headers.set(
    'Permissions-Policy',
    'camera=(), microphone=(), geolocation=()',
  )
  return response
}

export function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl

  if (pathname.startsWith('/logos/')) {
    return withSecurityHeaders(NextResponse.next())
  }

  const isAuth = request.cookies.has('mallihub_auth')
  const isLoginPage = pathname === '/login'

  if (!isAuth && !isLoginPage) {
    return withSecurityHeaders(
      NextResponse.redirect(new URL('/login', request.url)),
    )
  }

  if (isAuth && isLoginPage) {
    return withSecurityHeaders(
      NextResponse.redirect(new URL('/dashboard', request.url)),
    )
  }

  if (isAuth && request.nextUrl.pathname === '/') {
    return withSecurityHeaders(
      NextResponse.redirect(new URL('/dashboard', request.url)),
    )
  }

  return withSecurityHeaders(NextResponse.next())
}

export const config = {
  matcher: [
    '/((?!api|_next/static|_next/image|favicon.ico|manifest.webmanifest|icon|logos).*)',
  ],
}
