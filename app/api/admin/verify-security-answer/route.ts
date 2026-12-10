import { NextResponse } from 'next/server'
import { adminEnvironment } from '@/lib/env'
import { requestIp } from '@/lib/ip'
import { checkRateLimit } from '@/lib/ratelimit'
import { createSupabaseAdmin } from '@/lib/supabase-admin'
import { hashToken, verifyAdminOrigin, verifyPassword } from '@/lib/auth'
import { normalizeSecurityAnswer, type SecurityAnswerType } from '@/lib/security-answer'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

const MAX_ATTEMPTS = 3

export async function POST(request: Request) {
  if (!verifyAdminOrigin(request)) {
    return NextResponse.json(
      { ok: false, error: { code: 'forbidden', message: 'Invalid Origin' } },
      { status: 403 }
    )
  }

  const ip = requestIp(request)
  const rateLimit = checkRateLimit(`admin-verify-sec:${ip}`, 10, 15 * 60 * 1000)
  if (!rateLimit.allowed) {
    return NextResponse.json(
      {
        ok: false,
        exhausted: true,
        error: {
          code: 'rate_limited',
          message: 'Too many attempts. Please try again later.',
        },
      },
      {
        status: 429,
        headers: { 'Retry-After': String(rateLimit.retryAfter) },
      }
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

  let body: { token?: unknown; answer?: unknown }
  try {
    body = await request.json()
  } catch {
    return NextResponse.json(
      { ok: false, error: { code: 'bad_request', message: 'Invalid request payload.' } },
      { status: 400 }
    )
  }

  const token = typeof body.token === 'string' ? body.token.trim() : ''
  if (!token || token.length < 32 || token.length > 128) {
    return NextResponse.json(
      {
        ok: false,
        exhausted: true,
        error: {
          code: 'invalid_token',
          message: 'This reset link is invalid or has expired. Please request a new reset link.',
        },
      },
      { status: 400 }
    )
  }

  const tokenHash = hashToken(token)
  const { data: resetRow } = await supabase
    .from('admin_password_resets')
    .select('id, admin_id, expires_at, verified, failed_attempts, used')
    .eq('token_hash', tokenHash)
    .maybeSingle()

  if (!resetRow || resetRow.used || new Date(resetRow.expires_at).getTime() <= Date.now()) {
    return NextResponse.json(
      {
        ok: false,
        exhausted: true,
        error: {
          code: 'invalid_token',
          message: 'This reset link is invalid or has expired. Please request a new reset link.',
        },
      },
      { status: 400 }
    )
  }

  if (resetRow.failed_attempts >= MAX_ATTEMPTS) {
    await supabase.from('admin_password_resets').update({ used: true }).eq('id', resetRow.id)
    return NextResponse.json(
      {
        ok: false,
        exhausted: true,
        error: {
          code: 'too_many_attempts',
          message: 'Too many attempts. Please request a new reset link.',
        },
      },
      { status: 400 }
    )
  }

  const { data: admin } = await supabase
    .from('admin_users')
    .select('id, security_answer_hash, security_answer_type')
    .eq('id', resetRow.admin_id)
    .maybeSingle()

  if (!admin) {
    return NextResponse.json(
      {
        ok: false,
        exhausted: true,
        error: {
          code: 'invalid_token',
          message: 'This reset link is invalid or has expired. Please request a new reset link.',
        },
      },
      { status: 400 }
    )
  }

  const answerType: SecurityAnswerType =
    admin.security_answer_type === 'text' ? 'text' : 'date'
  const normalized = normalizeSecurityAnswer(body.answer, answerType)
  const matches =
    normalized !== null && (await verifyPassword(normalized, admin.security_answer_hash))

  if (!matches) {
    const nextAttempts = resetRow.failed_attempts + 1
    const exhausted = nextAttempts >= MAX_ATTEMPTS
    await supabase
      .from('admin_password_resets')
      .update({
        failed_attempts: nextAttempts,
        used: exhausted,
      })
      .eq('id', resetRow.id)

    if (exhausted) {
      return NextResponse.json(
        {
          ok: false,
          exhausted: true,
          error: {
            code: 'too_many_attempts',
            message: 'Too many attempts. Please request a new reset link.',
          },
        },
        { status: 400 }
      )
    }

    return NextResponse.json(
      {
        ok: false,
        exhausted: false,
        error: {
          code: 'incorrect_answer',
          message: 'That answer is incorrect.',
        },
      },
      { status: 400 }
    )
  }

  await supabase
    .from('admin_password_resets')
    .update({ verified: true })
    .eq('id', resetRow.id)

  return NextResponse.json({ ok: true, verified: true })
}
