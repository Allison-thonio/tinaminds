import Link from 'next/link'
import { createSupabaseAdmin } from '@/lib/supabase-admin'
import { hashToken } from '@/lib/auth'
import { ResetPasswordClient } from './reset-password-client'

export const dynamic = 'force-dynamic'

type SearchParams = Promise<{ token?: string | string[] }>

function InvalidTokenView({ message }: { message: string }) {
  return (
    <main className="admin-login-page">
      <Link href="/admin/login" className="admin-back-link">
        ← Back to admin sign-in
      </Link>
      <section className="admin-login-card">
        <span className="admin-eyebrow">Account recovery</span>
        <h1>Reset link unavailable</h1>
        <p className="form-error" role="alert" style={{ marginTop: 16 }}>
          {message}
        </p>
        <Link
          href="/admin/forgot-password"
          className="admin-login-submit"
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            justifyContent: 'center',
            textDecoration: 'none',
          }}
        >
          Request a new reset link
        </Link>
      </section>
    </main>
  )
}

export default async function AdminResetPasswordPage({
  searchParams,
}: {
  searchParams: SearchParams
}) {
  const resolved = await searchParams
  const rawToken = typeof resolved.token === 'string' ? resolved.token.trim() : ''

  if (!rawToken || rawToken.length < 32 || rawToken.length > 128) {
    return (
      <InvalidTokenView message="This reset link is invalid or has expired. Please request a new reset link." />
    )
  }

  const supabase = createSupabaseAdmin()
  if (!supabase) {
    return <InvalidTokenView message="Password reset is temporarily unavailable." />
  }

  const tokenHash = hashToken(rawToken)
  const { data: resetRow } = await supabase
    .from('admin_password_resets')
    .select('id, admin_id, expires_at, verified, failed_attempts, used')
    .eq('token_hash', tokenHash)
    .maybeSingle()

  if (
    !resetRow ||
    resetRow.used ||
    resetRow.failed_attempts >= 3 ||
    new Date(resetRow.expires_at).getTime() <= Date.now()
  ) {
    return (
      <InvalidTokenView message="This reset link is invalid or has expired. Please request a new reset link." />
    )
  }

  const { data: admin } = await supabase
    .from('admin_users')
    .select('security_question, security_answer_type')
    .eq('id', resetRow.admin_id)
    .maybeSingle()

  if (!admin) {
    return (
      <InvalidTokenView message="This reset link is invalid or has expired. Please request a new reset link." />
    )
  }

  return (
    <ResetPasswordClient
      token={rawToken}
      securityQuestion={admin.security_question}
      securityAnswerType={admin.security_answer_type === 'text' ? 'text' : 'date'}
      initialVerified={Boolean(resetRow.verified)}
    />
  )
}
