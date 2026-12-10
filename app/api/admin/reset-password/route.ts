import { NextResponse } from 'next/server'
import { adminEnvironment } from '@/lib/env'
import { requestIp } from '@/lib/ip'
import { checkRateLimit } from '@/lib/ratelimit'
import { createSupabaseAdmin } from '@/lib/supabase-admin'
import { hashPassword, hashToken, verifyAdminOrigin } from '@/lib/auth'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

export async function POST(request: Request) {
  if (!verifyAdminOrigin(request)) {
    return NextResponse.json(
      { ok: false, error: { code: 'forbidden', message: 'Invalid Origin' } },
      { status: 403 }
    )
  }

  const ip = requestIp(request)
  const rateLimit = checkRateLimit(`admin-reset-pw:${ip}`, 10, 15 * 60 * 1000)
  if (!rateLimit.allowed) {
    return NextResponse.json(
      {
        ok: false,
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

  let body: {
    token?: unknown
    newPassword?: unknown
    confirmPassword?: unknown
    confirm?: unknown
  }
  try {
    body = await request.json()
  } catch {
    return NextResponse.json(
      { ok: false, error: { code: 'bad_request', message: 'Invalid request payload.' } },
      { status: 400 }
    )
  }

  const token = typeof body.token === 'string' ? body.token.trim() : ''
  const newPassword = typeof body.newPassword === 'string' ? body.newPassword : ''
  const confirmPassword =
    typeof body.confirmPassword === 'string'
      ? body.confirmPassword
      : typeof body.confirm === 'string'
        ? body.confirm
        : ''

  if (!token || token.length < 32 || token.length > 128) {
    return NextResponse.json(
      {
        ok: false,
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
    .select('id, admin_id, expires_at, verified, used')
    .eq('token_hash', tokenHash)
    .maybeSingle()

  if (!resetRow || resetRow.used || new Date(resetRow.expires_at).getTime() <= Date.now()) {
    return NextResponse.json(
      {
        ok: false,
        error: {
          code: 'invalid_token',
          message: 'This reset link is invalid or has expired. Please request a new reset link.',
        },
      },
      { status: 400 }
    )
  }

  if (!resetRow.verified) {
    return NextResponse.json(
      {
        ok: false,
        error: {
          code: 'unverified',
          message: 'Please answer and verify your security question first.',
        },
      },
      { status: 403 }
    )
  }

  if (newPassword.length < 10 || newPassword.length > 256) {
    return NextResponse.json(
      {
        ok: false,
        error: {
          code: 'weak_password',
          message: 'New password must be at least 10 characters long.',
        },
      },
      { status: 400 }
    )
  }

  if (newPassword !== confirmPassword) {
    return NextResponse.json(
      {
        ok: false,
        error: {
          code: 'mismatch',
          message: 'New password and confirmation do not match.',
        },
      },
      { status: 400 }
    )
  }

  const newHash = await hashPassword(newPassword)
  const { error: updateAdminError } = await supabase
    .from('admin_users')
    .update({
      password_hash: newHash,
      must_change: false,
      updated_at: new Date().toISOString(),
    })
    .eq('id', resetRow.admin_id)

  if (updateAdminError) {
    console.error('[auth] Failed to reset admin password:', updateAdminError.message)
    return NextResponse.json(
      { ok: false, error: { code: 'db_error', message: 'Could not reset password.' } },
      { status: 500 }
    )
  }

  await supabase.from('admin_password_resets').update({ used: true }).eq('id', resetRow.id)
  await supabase
    .from('admin_password_resets')
    .delete()
    .eq('admin_id', resetRow.admin_id)
    .neq('id', resetRow.id)

  return NextResponse.json({ ok: true })
}
