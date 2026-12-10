'use client'

import { useRef, useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { Calendar } from 'lucide-react'
import { PasswordField } from '@/components/admin/password-field'

type Props = {
  token: string
  securityQuestion: string
  securityAnswerType: 'date' | 'text'
  initialVerified: boolean
}

export function ResetPasswordClient({
  token,
  securityQuestion,
  securityAnswerType,
  initialVerified,
}: Props) {
  const router = useRouter()
  const datePickerRef = useRef<HTMLInputElement>(null)

  const [verified, setVerified] = useState(initialVerified)
  const [exhausted, setExhausted] = useState(false)
  const [answer, setAnswer] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [done, setDone] = useState(false)

  function openDatePicker() {
    const input = datePickerRef.current
    if (!input) return
    if (typeof input.showPicker === 'function') {
      try {
        input.showPicker()
        return
      } catch {
        // Fallback below
      }
    }
    input.focus()
    input.click()
  }

  async function verifyAnswer(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setBusy(true)
    setError('')

    try {
      const response = await fetch('/api/admin/verify-security-answer', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ token, answer }),
      })
      const result = (await response.json()) as {
        ok?: boolean
        verified?: boolean
        exhausted?: boolean
        error?: { message?: string }
      }

      if (!response.ok || !result.ok) {
        if (result.exhausted) setExhausted(true)
        setError(result.error?.message ?? 'That answer is incorrect.')
      } else {
        setVerified(true)
        setAnswer('')
      }
    } catch {
      setError('Unable to verify answer right now. Please try again.')
    } finally {
      setBusy(false)
    }
  }

  async function submitReset(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError('')

    if (newPassword.length < 10) {
      setError('New password must be at least 10 characters long.')
      return
    }
    if (newPassword !== confirmPassword) {
      setError('New password and confirmation do not match.')
      return
    }

    setBusy(true)
    try {
      const response = await fetch('/api/admin/reset-password', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ token, newPassword, confirmPassword }),
      })
      const result = (await response.json()) as {
        ok?: boolean
        error?: { message?: string }
      }

      if (!response.ok || !result.ok) {
        setError(result.error?.message ?? 'Could not reset password.')
      } else {
        setDone(true)
        setTimeout(() => {
          router.push('/admin/login')
        }, 1800)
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
        <span className="admin-eyebrow">
          {done ? 'Password updated' : verified ? 'Step 2 of 2' : 'Step 1 of 2'}
        </span>
        <h1>{done ? 'Password reset' : verified ? 'Set a new password' : 'Security verification'}</h1>

        {done ? (
          <div>
            <div className="admin-status-notice is-success" role="status">
              Your admin password has been updated. Redirecting to sign in…
            </div>
            <div style={{ marginTop: 18 }}>
              <Link href="/admin/login" className="admin-login-submit" style={{ display: 'inline-flex', alignItems: 'center', justifyContent: 'center', textDecoration: 'none' }}>
                Go to sign in
              </Link>
            </div>
          </div>
        ) : !verified ? (
          exhausted ? (
            <div>
              <p className="form-error" role="alert">
                {error || 'Too many attempts. Please request a new reset link.'}
              </p>
              <Link
                href="/admin/forgot-password"
                className="admin-login-submit"
                style={{ display: 'inline-flex', alignItems: 'center', justifyContent: 'center', textDecoration: 'none' }}
              >
                Request a new reset link
              </Link>
            </div>
          ) : (
            <form onSubmit={verifyAnswer}>
              <p className="admin-login-description">
                Answer your security question to continue resetting your password.
              </p>
              <div className="admin-security-question-box">
                <strong>{securityQuestion}</strong>
              </div>

              <div className="admin-field-group">
                <label className="admin-password" htmlFor="security-answer">
                  Your answer
                </label>
                {securityAnswerType === 'date' ? (
                  <div className="admin-password-control admin-date-control">
                    <input
                      id="security-answer"
                      type="text"
                      value={answer}
                      onChange={(event) => setAnswer(event.target.value)}
                      autoComplete="off"
                      required
                    />
                    <div className="admin-date-picker-wrap">
                      <button
                        type="button"
                        onClick={openDatePicker}
                        aria-label="Pick a date from calendar"
                        title="Pick a date from calendar"
                        className="admin-date-picker-btn"
                      >
                        <Calendar size={18} />
                      </button>
                      <input
                        ref={datePickerRef}
                        type="date"
                        tabIndex={-1}
                        aria-hidden="true"
                        className="admin-hidden-date-input"
                        onChange={(event) => {
                          if (event.target.value) {
                            setAnswer(event.target.value)
                          }
                        }}
                      />
                    </div>
                  </div>
                ) : (
                  <div className="admin-password-control">
                    <input
                      id="security-answer"
                      type="text"
                      value={answer}
                      onChange={(event) => setAnswer(event.target.value)}
                      autoComplete="off"
                      required
                    />
                  </div>
                )}
              </div>

              {error && (
                <p className="form-error" role="alert">
                  {error}
                </p>
              )}

              <button className="admin-login-submit" disabled={busy}>
                {busy ? 'Verifying…' : 'Verify answer'}
              </button>
            </form>
          )
        ) : (
          <form onSubmit={submitReset}>
            <p className="admin-login-description">
              Choose a strong new password of at least 10 characters.
            </p>

            <PasswordField
              id="reset-new-password"
              label="New password"
              value={newPassword}
              onChange={setNewPassword}
              autoComplete="new-password"
              showStrengthHint
            />

            <PasswordField
              id="reset-confirm-password"
              label="Confirm new password"
              value={confirmPassword}
              onChange={setConfirmPassword}
              autoComplete="new-password"
            />

            {error && (
              <p className="form-error" role="alert">
                {error}
              </p>
            )}

            <button className="admin-login-submit" disabled={busy}>
              {busy ? 'Saving password…' : 'Reset password'}
            </button>
          </form>
        )}
      </section>
    </main>
  )
}
