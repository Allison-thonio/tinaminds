import 'server-only'
import { createHash } from 'node:crypto'
import bcrypt from 'bcryptjs'
import { SignJWT, jwtVerify } from 'jose'
import { getSessionSecret, getSiteUrl } from '@/lib/env'

export const SESSION_COOKIE_NAME = 'admin_session'
export const SESSION_DURATION_SECONDS = 8 * 60 * 60 // 8 hours
export const BCRYPT_COST = 12

// Precomputed valid bcrypt hash (cost 12) for constant-time rejection when email does not exist
const DUMMY_BCRYPT_HASH = '$2b$12$C6UzMDM.H6dfI/f/IKcEeO6V5N2D6f3j3E3p3N0G6J7y2S8X6a7Gu'

export type AdminSession = {
  adminId: string
  mustChange: boolean
}

function getSecretKey(): Uint8Array {
  const secret = getSessionSecret()
  if (!secret || secret.length < 32) {
    throw new Error('SESSION_SECRET is not configured or is shorter than 32 characters.')
  }
  return new TextEncoder().encode(secret)
}

export async function createSessionToken(adminId: string, mustChange: boolean): Promise<string> {
  const secretKey = getSecretKey()
  return await new SignJWT({ mustChange })
    .setProtectedHeader({ alg: 'HS256' })
    .setSubject(adminId)
    .setIssuedAt()
    .setExpirationTime('8h')
    .sign(secretKey)
}

export async function verifySessionToken(token: string): Promise<AdminSession | null> {
  try {
    const secretKey = getSecretKey()
    const { payload } = await jwtVerify(token, secretKey, { algorithms: ['HS256'] })
    if (typeof payload.sub !== 'string' || !payload.sub) return null
    if (typeof payload.mustChange !== 'boolean') return null
    return {
      adminId: payload.sub,
      mustChange: payload.mustChange,
    }
  } catch {
    return null
  }
}

export async function hashPassword(plain: string): Promise<string> {
  return await bcrypt.hash(plain, BCRYPT_COST)
}

export async function verifyPassword(candidate: string, passwordHash: string): Promise<boolean> {
  return await bcrypt.compare(candidate, passwordHash)
}

export async function verifyDummyPassword(candidate: string): Promise<void> {
  await bcrypt.compare(candidate, DUMMY_BCRYPT_HASH).catch(() => false)
}

export function hashToken(rawToken: string): string {
  return createHash('sha256').update(rawToken).digest('hex')
}

export function parseSessionCookie(cookieHeader: string | null | undefined): string | null {
  if (!cookieHeader) return null
  const cookies = cookieHeader.split(';').map((c) => c.trim())
  for (const cookie of cookies) {
    if (cookie.startsWith(`${SESSION_COOKIE_NAME}=`)) {
      return cookie.slice(SESSION_COOKIE_NAME.length + 1)
    }
  }
  return null
}

export async function getAdminSession(request: Request): Promise<AdminSession | null> {
  const cookieHeader = request.headers.get('cookie')
  const token = parseSessionCookie(cookieHeader)
  if (!token) return null
  return await verifySessionToken(token)
}

export async function isAuthenticatedAdmin(request: Request): Promise<boolean> {
  const session = await getAdminSession(request)
  return Boolean(session && !session.mustChange)
}

export function buildSessionCookie(token: string, maxAge = SESSION_DURATION_SECONDS) {
  return {
    name: SESSION_COOKIE_NAME,
    value: token,
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax' as const,
    path: '/',
    maxAge,
  }
}

export function verifyAdminOrigin(request: Request): boolean {
  const origin = request.headers.get('origin') || request.headers.get('referer')
  const host = request.headers.get('x-forwarded-host') || request.headers.get('host')

  if (!origin) {
    return process.env.NODE_ENV !== 'production'
  }

  try {
    const originHost = new URL(origin).host

    if (host && (originHost === host || originHost === host.split(':')[0])) {
      return true
    }

    const siteUrl = getSiteUrl()
    if (siteUrl) {
      try {
        const siteHost = new URL(siteUrl).host
        if (originHost === siteHost || originHost === siteHost.split(':')[0]) {
          return true
        }
      } catch {
        // Ignore malformed SITE_URL
      }
    }

    const vercelUrl = process.env.VERCEL_URL
    if (vercelUrl && (originHost === vercelUrl || originHost === vercelUrl.split(':')[0])) {
      return true
    }

    if (process.env.NODE_ENV !== 'production') {
      if (originHost.startsWith('localhost') || originHost.startsWith('127.0.0.1')) {
        return true
      }
    }

    return false
  } catch {
    return false
  }
}
