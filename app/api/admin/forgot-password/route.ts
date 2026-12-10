import { randomBytes } from 'node:crypto'
import { NextResponse } from 'next/server'
import { adminEnvironment, getSiteUrl } from '@/lib/env'
import { requestIp } from '@/lib/ip'
import { checkRateLimit } from '@/lib/ratelimit'
import { createSupabaseAdmin } from '@/lib/supabase-admin'
import { hashToken, verifyAdminOrigin } from '@/lib/auth'
import { sendAdminPasswordResetEmail } from '@/lib/email/admin-reset'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

const GENERIC_SUCCESS_MESSAGE = 'If that email exists, a reset link has been sent.'
const TOKEN_TTL_MS = 30 * 60 * 1000 // 30 minutes

export async function POST(request: Request) {
  if (!verifyAdminOrigin(request)) {
    return NextResponse.json(
      { ok: false, error: { code: 'forbidden', message: 'Invalid Origin' } },
      { status: 403 }
    )
  }

  const ip = requestIp(request)
  const rateLimit = checkRateLimit(`admin-forgot:${ip}`, 5, 15 * 60 * 1000)
  if (!rateLimit.allowed) {
    return NextResponse.json(
      {
        ok: false,
        error: {
          code: 'rate_limited',
          message: 'Too many requests. Please try again later.',
        },
      },
      {
        status: 429,
        headers: { 'Retry-After': String(rateLimit.retryAfter) },
      }
    )
  }

  let body: { email?: unknown }
  try {
    body = await request.json()
  } catch {
    return NextResponse.json(
      { ok: false, error: { code: 'bad_request', message: 'Invalid request payload.' } },
      { status: 400 }
    )
  }

  const email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : ''
  if (!email) {
    return NextResponse.json(
      { ok: false, error: { code: 'bad_request', message: 'Please enter your email address.' } },
      { status: 400 }
    )
  }

  const { missing } = adminEnvironment()
  const supabase = createSupabaseAdmin()
  if (missing.length || !supabase) {
    return NextResponse.json(
      { ok: false, error: { code: 'service_unavailable', message: 'Service unavailable.' } },
      { status: 503 }
    )
  }

  if (email.length <= 254 && email.includes('@')) {
    const { data: admin } = await supabase
      .from('admin_users')
      .select('id, email')
      .eq('email', email)
      .maybeSingle()

    if (admin) {
      // Delete older pending tokens for this admin
      await supabase
        .from('admin_password_resets')
        .delete()
        .eq('admin_id', admin.id)
        .eq('used', false)

      const rawToken = randomBytes(32).toString('hex')
      const tokenHash = hashToken(rawToken)
      const expiresAt = new Date(Date.now() + TOKEN_TTL_MS).toISOString()

      const { error: insertError } = await supabase.from('admin_password_resets').insert({
        admin_id: admin.id,
        token_hash: tokenHash,
        expires_at: expiresAt,
      })

      if (!insertError) {
        const baseUrl = (getSiteUrl() || new URL(request.url).origin).replace(/\/+$/, '')
        const resetUrl = `${baseUrl}/admin/reset-password?token=${rawToken}`
        await sendAdminPasswordResetEmail(admin.email, resetUrl)
      }
    }
  }

  // Always return the same generic message to prevent account enumeration
  return NextResponse.json({ ok: true, message: GENERIC_SUCCESS_MESSAGE })
}
