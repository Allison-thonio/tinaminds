'use client'

import { useState } from 'react'
import Link from 'next/link'

export default function AdminForgotPasswordPage() {
  const [email, setEmail] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [submittedMessage, setSubmittedMessage] = useState('')

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setBusy(true)
    setError('')
    setSubmittedMessage('')

    try {
      const response = await fetch('/api/admin/forgot-password', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ email }),
      })
      const result = (await response.json()) as {
        ok?: boolean
        message?: string
        error?: { message?: string }
      }

      if (!response.ok || !result.ok) {
        setError(result.error?.message ?? 'Unable to process request right now.')
      } else {
        setSubmittedMessage(result.message ?? 'If that email exists, a reset link has been sent.')
      }
    } catch {
      setError('Unable to reach the server. Please try again.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <main className="admin-login-page">
      <Link href="/admin/login" className="admin-back-link">
        ← Back to admin sign-in
      </Link>
      <section className="admin-login-card">
        <span className="admin-eyebrow">Account recovery</span>
        <h1>Forgot password</h1>
        <p className="admin-login-description">
          Enter your admin email address and we&apos;ll send a reset link if an account matches.
        </p>

        {submittedMessage ? (
          <div>
            <div className="admin-status-notice is-success" role="status">
              {submittedMessage}
            </div>
            <p className="admin-login-description" style={{ marginTop: 16, marginBottom: 0 }}>
              The link expires in 30 minutes. Check your inbox and spam folder.
            </p>
          </div>
        ) : (
          <form onSubmit={handleSubmit}>
            <div className="admin-field-group">
              <label className="admin-password" htmlFor="forgot-email">
                Email address
              </label>
              <div className="admin-password-control">
                <input
                  id="forgot-email"
                  type="email"
                  autoComplete="email"
                  inputMode="email"
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                  required
                />
              </div>
            </div>

            {error && (
              <p className="form-error" role="alert">
                {error}
              </p>
            )}

            <button className="admin-login-submit" disabled={busy}>
              {busy ? 'Sending link…' : 'Send reset link'}
            </button>
          </form>
        )}
      </section>
    </main>
  )
}
