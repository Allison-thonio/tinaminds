import { NextResponse } from 'next/server'
import { adminEnvironment } from '@/lib/env'
import { requestIp } from '@/lib/ip'
import { createSupabaseAdmin } from '@/lib/supabase-admin'
import {
  verifyPassword,
  verifyDummyPassword,
  createSessionToken,
  verifyAdminOrigin,
  buildSessionCookie,
} from '@/lib/auth'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

const MAX_FAILED_ATTEMPTS = 5
const WINDOW_MS = 15 * 60 * 1000

export async function POST(request: Request) {
  if (!verifyAdminOrigin(request)) {
    return NextResponse.json(
      { ok: false, error: { code: 'forbidden', message: 'Invalid Origin' } },
      { status: 403 }
    )
  }

  const { missing } = adminEnvironment()
  if (missing.length) {
    console.warn(`[config] Admin sign-in disabled. Missing: ${missing.join(', ')}`)
    return NextResponse.json(
      {
        ok: false,
        error: {
          code: 'service_unavailable',
          message: 'Admin sign-in is not configured.',
        },
      },
      { status: 503 }
    )
  }

  const supabase = createSupabaseAdmin()
  if (!supabase) {
    return NextResponse.json(
      {
        ok: false,
        error: {
          code: 'service_unavailable',
          message: 'Admin sign-in is not configured.',
        },
      },
      { status: 503 }
    )
  }

  let body: { email?: unknown; password?: unknown }
  try {
    body = await request.json()
  } catch {
    return NextResponse.json(
      {
        ok: false,
        error: {
          code: 'bad_request',
          message: 'Invalid request payload.',
        },
      },
      { status: 400 }
    )
  }

  const email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : ''
  const password = typeof body.password === 'string' ? body.password : ''

  if (!email || email.length > 254 || !password || password.length > 256) {
    return NextResponse.json(
      {
        ok: false,
        error: {
          code: 'unauthorized',
          message: 'Invalid email or password',
        },
      },
      { status: 401 }
    )
  }

  const ip = requestIp(request)
  const attemptKey = `${ip}:${email}`
  const windowStart = new Date(Date.now() - WINDOW_MS).toISOString()

  // Rate limit: max 5 failed attempts per IP+email per 15 minutes
  const { count: failedCount, error: countError } = await supabase
    .from('login_attempts')
    .select('id', { count: 'exact', head: true })
    .eq('key', attemptKey)
    .gte('created_at', windowStart)

  if (!countError && (failedCount ?? 0) >= MAX_FAILED_ATTEMPTS) {
    return NextResponse.json(
      {
        ok: false,
        error: {
          code: 'rate_limited',
          message: 'Too many sign-in attempts. Please try again later.',
        },
      },
      {
        status: 429,
        headers: { 'Retry-After': String(Math.ceil(WINDOW_MS / 1000)) },
      }
    )
  }

  const { data: admin, error: lookupError } = await supabase
    .from('admin_users')
    .select('id, email, password_hash, must_change')
    .eq('email', email)
    .maybeSingle()

  if (lookupError) {
    console.error('[auth] Admin lookup failed:', lookupError.message)
    return NextResponse.json(
      {
        ok: false,
        error: {
          code: 'service_unavailable',
          message: 'Admin sign-in is temporarily unavailable.',
        },
      },
      { status: 503 }
    )
  }

  if (!admin) {
    await verifyDummyPassword(password)
    await supabase.from('login_attempts').insert({ key: attemptKey })
    return NextResponse.json(
      {
        ok: false,
        error: {
          code: 'unauthorized',
          message: 'Invalid email or password',
        },
      },
      { status: 401 }
    )
  }

  const passwordValid = await verifyPassword(password, admin.password_hash)
  if (!passwordValid) {
    await supabase.from('login_attempts').insert({ key: attemptKey })
    return NextResponse.json(
      {
        ok: false,
        error: {
          code: 'unauthorized',
          message: 'Invalid email or password',
        },
      },
      { status: 401 }
    )
  }

  // Clear recorded failed attempts for this IP+email after valid login
  await supabase.from('login_attempts').delete().eq('key', attemptKey)

  const mustChange = Boolean(admin.must_change)
  const token = await createSessionToken(admin.id, mustChange)

  const response = NextResponse.json({ ok: true, mustChange })
  response.cookies.set(buildSessionCookie(token))

  return response
}
