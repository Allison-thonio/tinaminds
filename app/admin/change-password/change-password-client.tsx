'use client'

import { useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { PasswordField } from '@/components/admin/password-field'

type Props = {
  mustChange: boolean
  currentSecurityQuestion: string
}

export function ChangePasswordClient({ mustChange, currentSecurityQuestion }: Props) {
  const router = useRouter()

  const [currentPassword, setCurrentPassword] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')

  // First-login only security question customization
  const [updateSecurityQuestion, setUpdateSecurityQuestion] = useState(true)
  const [securityQuestion, setSecurityQuestion] = useState('')
  const [securityAnswer, setSecurityAnswer] = useState('')

  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState(false)

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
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
    if (newPassword === currentPassword) {
      setError('New password must be different from your current password.')
      return
    }

    if (mustChange && updateSecurityQuestion) {
      if (securityQuestion.trim().length < 5) {
        setError('Please enter a security question (at least 5 characters).')
        return
      }
      if (securityAnswer.trim().length < 2) {
        setError('Please enter an answer to your security question.')
        return
      }
    }

    setBusy(true)
    try {
      const response = await fetch('/api/admin/change-password', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          currentPassword,
          newPassword,
          confirmPassword,
          updateSecurityQuestion: mustChange ? updateSecurityQuestion : false,
          securityQuestion: mustChange && updateSecurityQuestion ? securityQuestion : undefined,
          securityAnswer: mustChange && updateSecurityQuestion ? securityAnswer : undefined,
        }),
      })
      const result = (await response.json()) as {
        ok?: boolean
        error?: { message?: string }
      }

      if (!response.ok || !result.ok) {
        setError(result.error?.message ?? 'Could not update password.')
      } else {
        setSuccess(true)
        router.push('/admin')
        router.refresh()
      }
    } catch {
      setError('Unable to reach the server. Please try again.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <main className="admin-login-page">
      {!mustChange ? (
        <Link href="/admin" className="admin-back-link">
          ← Back to dashboard
        </Link>
      ) : (
        <span className="admin-back-link" aria-hidden="true">
          Tina Like Minds Admin
        </span>
      )}

      <section className="admin-login-card" style={{ width: 'min(100%, 490px)' }}>
        <span className="admin-eyebrow">
          {mustChange ? 'Required first-login setup' : 'Account security'}
        </span>
        <h1>Change password</h1>
        <p className="admin-login-description">
          {mustChange
            ? 'You are signed in with a temporary password. Please set a personal password before accessing the registry.'
            : 'Update your admin account password. Choose at least 10 characters.'}
        </p>

        {success ? (
          <div className="admin-status-notice is-success" role="status">
            Password updated successfully. Redirecting to dashboard…
          </div>
        ) : (
          <form onSubmit={handleSubmit}>
            <PasswordField
              id="current-password"
              label="Current password"
              value={currentPassword}
              onChange={setCurrentPassword}
              autoComplete="current-password"
            />

            <PasswordField
              id="new-password"
              label="New password"
              value={newPassword}
              onChange={setNewPassword}
              autoComplete="new-password"
              showStrengthHint
            />

            <PasswordField
              id="confirm-password"
              label="Confirm new password"
              value={confirmPassword}
              onChange={setConfirmPassword}
              autoComplete="new-password"
            />

            {mustChange && (
              <div className="admin-security-box">
                <span className="admin-eyebrow" style={{ display: 'block', marginBottom: 6 }}>
                  Recovery question
                </span>
                <p className="admin-security-note">
                  Choose something only you know. This protects password recovery via email.
                </p>

                <div className="admin-radio-group">
                  <label className="admin-radio-option">
                    <input
                      type="radio"
                      name="securityQuestionMode"
                      checked={updateSecurityQuestion}
                      onChange={() => setUpdateSecurityQuestion(true)}
                    />
                    <span>Choose my own security question (Recommended)</span>
                  </label>
                  <label className="admin-radio-option">
                    <input
                      type="radio"
                      name="securityQuestionMode"
                      checked={!updateSecurityQuestion}
                      onChange={() => setUpdateSecurityQuestion(false)}
                    />
                    <span>Keep the default question (&ldquo;{currentSecurityQuestion}&rdquo;)</span>
                  </label>
                </div>

                {updateSecurityQuestion && (
                  <div style={{ marginTop: 14 }}>
                    <div className="admin-field-group">
                      <label className="admin-password" htmlFor="custom-security-question">
                        Your security question
                      </label>
                      <div className="admin-password-control">
                        <input
                          id="custom-security-question"
                          type="text"
                          placeholder="e.g. What was my first school?"
                          value={securityQuestion}
                          onChange={(event) => setSecurityQuestion(event.target.value)}
                          required
                        />
                      </div>
                    </div>

                    <div className="admin-field-group" style={{ marginBottom: 0 }}>
                      <label className="admin-password" htmlFor="custom-security-answer">
                        Your answer
                      </label>
                      <div className="admin-password-control">
                        <input
                          id="custom-security-answer"
                          type="text"
                          autoComplete="off"
                          value={securityAnswer}
                          onChange={(event) => setSecurityAnswer(event.target.value)}
                          required
                        />
                      </div>
                    </div>
                  </div>
                )}
              </div>
            )}

            {error && (
              <p className="form-error" role="alert">
                {error}
              </p>
            )}

            <button className="admin-login-submit" disabled={busy}>
              {busy ? 'Updating password…' : 'Save new password'}
            </button>
          </form>
        )}
      </section>
    </main>
  )
}
