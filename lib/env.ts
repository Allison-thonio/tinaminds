export function getSupabaseUrl(): string | undefined {
  return process.env.NEXT_PUBLIC_SUPABASE_URL || process.env.SUPABASE_URL
}

export function getSiteUrl(): string | undefined {
  return process.env.NEXT_PUBLIC_SITE_URL || process.env.SITE_URL
}

export function getSessionSecret(): string | undefined {
  return process.env.SESSION_SECRET || process.env.ADMIN_SESSION_SECRET
}

export function registrationEnvironment() {
  const missing: string[] = []
  if (!getSupabaseUrl()) missing.push('NEXT_PUBLIC_SUPABASE_URL')
  if (!process.env.SUPABASE_SERVICE_ROLE_KEY) missing.push('SUPABASE_SERVICE_ROLE_KEY')
  if (!getSiteUrl()) missing.push('NEXT_PUBLIC_SITE_URL')
  return missing.length ? { missing } : { missing: [], ready: true as const }
}

export function adminEnvironment() {
  const missing: string[] = []
  if (!getSupabaseUrl()) missing.push('NEXT_PUBLIC_SUPABASE_URL')
  if (!process.env.SUPABASE_SERVICE_ROLE_KEY) missing.push('SUPABASE_SERVICE_ROLE_KEY')
  const secret = getSessionSecret()
  if (!secret || secret.length < 32) missing.push('SESSION_SECRET')
  return missing.length ? { missing } : { missing: [], ready: true as const }
}

export function turnstileEnabled() {
  return Boolean(process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY && process.env.TURNSTILE_SECRET_KEY)
}
