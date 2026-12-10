'use client'

import { useState } from 'react'

type PasswordFieldProps = {
  id: string
  label: string
  value: string
  onChange: (value: string) => void
  autoComplete?: string
  showStrengthHint?: boolean
  required?: boolean
}

function getPasswordStrength(password: string): { label: string; color: string; metLength: boolean } {
  const metLength = password.length >= 10
  if (!password) {
    return { label: 'Use at least 10 characters.', color: 'var(--ink-600)', metLength: false }
  }
  if (!metLength) {
    return {
      label: `Too short (${password.length}/10 characters minimum).`,
      color: 'var(--danger-600)',
      metLength: false,
    }
  }
  const hasLower = /[a-z]/.test(password)
  const hasUpper = /[A-Z]/.test(password)
  const hasDigit = /\d/.test(password)
  const hasSymbol = /[^a-zA-Z0-9]/.test(password)
  const score = [hasLower, hasUpper, hasDigit, hasSymbol].filter(Boolean).length

  if (password.length >= 14 && score >= 3) {
    return { label: 'Strong password.', color: 'var(--success-600)', metLength: true }
  }
  if (score >= 2) {
    return { label: 'Good password. Adding symbols or extra length makes it stronger.', color: 'var(--accent-600)', metLength: true }
  }
  return { label: 'Fair length. Mix uppercase, numbers, or symbols for better security.', color: 'var(--accent-600)', metLength: true }
}

export function PasswordField({
  id,
  label,
  value,
  onChange,
  autoComplete = 'new-password',
  showStrengthHint = false,
  required = true,
}: PasswordFieldProps) {
  const [visible, setVisible] = useState(false)
  const strength = showStrengthHint ? getPasswordStrength(value) : null

  return (
    <div className="admin-field-group">
      <label className="admin-password" htmlFor={id}>
        {label}
      </label>
      <div className="admin-password-control">
        <input
          id={id}
          type={visible ? 'text' : 'password'}
          autoComplete={autoComplete}
          value={value}
          onChange={(event) => onChange(event.target.value)}
          required={required}
        />
        <button
          type="button"
          aria-label={visible ? `Hide ${label.toLowerCase()}` : `Show ${label.toLowerCase()}`}
          aria-pressed={visible}
          onClick={() => setVisible((prev) => !prev)}
        >
          {visible ? 'Hide' : 'Show'}
        </button>
      </div>
      {strength && (
        <p className="admin-strength-hint" style={{ color: strength.color }}>
          {strength.label}
        </p>
      )}
    </div>
  )
}
