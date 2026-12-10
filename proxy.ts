import { NextResponse, type NextRequest } from 'next/server'
import { jwtVerify } from 'jose'

const PUBLIC_ADMIN_PAGES = new Set([
  '/admin/login',
  '/admin/forgot-password',
  '/admin/reset-password',
])

const PUBLIC_ADMIN_APIS = new Set([
  '/api/admin/login',
  '/api/admin/logout',
  '/api/admin/forgot-password',
  '/api/admin/reset-password',
  '/api/admin/verify-security-answer',
])

type VerifiedPayload = {
  adminId: string
  mustChange: boolean
}

async function verifyRequestJwt(request: NextRequest): Promise<VerifiedPayload | null> {
  const token = request.cookies.get('admin_session')?.value
  if (!token) return null

  const secret = process.env.SESSION_SECRET || process.env.ADMIN_SESSION_SECRET
  if (!secret || secret.length < 32) return null

  try {
    const secretKey = new TextEncoder().encode(secret)
    const { payload } = await jwtVerify(token, secretKey, { algorithms: ['HS256'] })
    if (typeof payload.sub !== 'string' || !payload.sub) return null
    if (typeof payload.mustChange !== 'boolean') return null
    return { adminId: payload.sub, mustChange: payload.mustChange }
  } catch {
    return null
  }
}

export async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl

  // 1. Protect /api/admin/*
  if (pathname.startsWith('/api/admin')) {
    if (PUBLIC_ADMIN_APIS.has(pathname)) {
      return NextResponse.next()
    }

    const session = await verifyRequestJwt(request)
    if (!session) {
      return NextResponse.json(
        { ok: false, error: { code: 'unauthorized', message: 'Unauthorized' } },
        { status: 401 }
      )
    }

    if (session.mustChange && pathname !== '/api/admin/change-password') {
      return NextResponse.json(
        {
          ok: false,
          error: {
            code: 'password_change_required',
            message: 'You must change your temporary password before continuing.',
          },
        },
        { status: 403 }
      )
    }

    return NextResponse.next()
  }

  // 2. Protect /admin/*
  if (pathname.startsWith('/admin')) {
    const isPublicPage = PUBLIC_ADMIN_PAGES.has(pathname)
    const session = await verifyRequestJwt(request)

    if (isPublicPage) {
      if (session && pathname === '/admin/login') {
        const dest = session.mustChange ? '/admin/change-password' : '/admin'
        return NextResponse.redirect(new URL(dest, request.url))
      }
      return NextResponse.next()
    }

    if (!session) {
      return NextResponse.redirect(new URL('/admin/login', request.url))
    }

    if (session.mustChange && pathname !== '/admin/change-password') {
      return NextResponse.redirect(new URL('/admin/change-password', request.url))
    }

    return NextResponse.next()
  }

  return NextResponse.next()
}

export const middleware = proxy

export const config = {
  matcher: ['/admin/:path*', '/api/admin/:path*'],
}
