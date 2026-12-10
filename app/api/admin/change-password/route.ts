import { NextResponse } from 'next/server'
import { adminEnvironment } from '@/lib/env'
import { createSupabaseAdmin } from '@/lib/supabase-admin'
import {
  getAdminSession,
  verifyAdminOrigin,
  verifyPassword,
  hashPassword,
  createSessionToken,
  buildSessionCookie,
} from '@/lib/auth'
import { normalizeTextAnswer } from '@/lib/security-answer'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

export async function POST(request: Request) {
  if (!verifyAdminOrigin(request)) {
    return NextResponse.json(
      { ok: false, error: { code: 'forbidden', message: 'Invalid Origin' } },
      { status: 403 }
    )
  }

  const session = await getAdminSession(request)
  if (!session) {
    return NextResponse.json(
      { ok: false, error: { code: 'unauthorized', message: 'Unauthorized' } },
      { status: 401 }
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
    currentPassword?: unknown
    newPassword?: unknown
    confirmPassword?: unknown
    confirm?: unknown
    updateSecurityQuestion?: unknown
    securityQuestion?: unknown
    securityAnswer?: unknown
  }

  try {
    body = await request.json()
  } catch {
    return NextResponse.json(
      { ok: false, error: { code: 'bad_request', message: 'Invalid request payload.' } },
      { status: 400 }
    )
  }

  const currentPassword = typeof body.currentPassword === 'string' ? body.currentPassword : ''
  const newPassword = typeof body.newPassword === 'string' ? body.newPassword : ''
  const confirmPassword =
    typeof body.confirmPassword === 'string'
      ? body.confirmPassword
      : typeof body.confirm === 'string'
        ? body.confirm
        : ''

  if (!currentPassword || currentPassword.length > 256) {
    return NextResponse.json(
      { ok: false, error: { code: 'bad_request', message: 'Please enter your current password.' } },
      { status: 400 }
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

  const { data: admin, error: lookupError } = await supabase
    .from('admin_users')
    .select('id, password_hash, must_change')
    .eq('id', session.adminId)
    .maybeSingle()

  if (lookupError || !admin) {
    return NextResponse.json(
      { ok: false, error: { code: 'unauthorized', message: 'Unauthorized' } },
      { status: 401 }
    )
  }

  const currentMatches = await verifyPassword(currentPassword, admin.password_hash)
  if (!currentMatches) {
    return NextResponse.json(
      {
        ok: false,
        error: {
          code: 'invalid_password',
          message: 'Current password is incorrect.',
        },
      },
      { status: 400 }
    )
  }

  const isSamePassword =
    newPassword === currentPassword || (await verifyPassword(newPassword, admin.password_hash))
  if (isSamePassword) {
    return NextResponse.json(
      {
        ok: false,
        error: {
          code: 'same_password',
          message: 'New password must be different from your current password.',
        },
      },
      { status: 400 }
    )
  }

  const updateFields: {
    password_hash: string
    must_change: boolean
    updated_at: string
    security_question?: string
    security_answer_hash?: string
    security_answer_type?: 'text'
  } = {
    password_hash: await hashPassword(newPassword),
    must_change: false,
    updated_at: new Date().toISOString(),
  }

  // First-login only: allow setting a custom security question + answer
  if (admin.must_change && body.updateSecurityQuestion === true) {
    const question =
      typeof body.securityQuestion === 'string'
        ? body.securityQuestion.trim().replace(/\s+/g, ' ')
        : ''
    const normalizedAnswer = normalizeTextAnswer(body.securityAnswer)

    if (question.length < 5 || question.length > 200) {
      return NextResponse.json(
        {
          ok: false,
          error: {
            code: 'invalid_question',
            message: 'Security question must be between 5 and 200 characters.',
          },
        },
        { status: 400 }
      )
    }

    if (!normalizedAnswer || normalizedAnswer.length < 2) {
      return NextResponse.json(
        {
          ok: false,
          error: {
            code: 'invalid_answer',
            message: 'Please provide a valid security answer (at least 2 characters).',
          },
        },
        { status: 400 }
      )
    }

    updateFields.security_question = question
    updateFields.security_answer_hash = await hashPassword(normalizedAnswer)
    updateFields.security_answer_type = 'text'
  }

  const { error: updateError } = await supabase
    .from('admin_users')
    .update(updateFields)
    .eq('id', admin.id)

  if (updateError) {
    console.error('[auth] Failed to update admin password:', updateError.message)
    return NextResponse.json(
      { ok: false, error: { code: 'db_error', message: 'Could not update password.' } },
      { status: 500 }
    )
  }

  const freshToken = await createSessionToken(admin.id, false)
  const response = NextResponse.json({ ok: true })
  response.cookies.set(buildSessionCookie(freshToken))
  return response
}
