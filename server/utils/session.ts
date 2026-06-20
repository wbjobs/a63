import crypto from 'node:crypto'

const COOKIE_NAME = 'release_pulse_session'
const COOKIE_MAX_AGE = 60 * 60 * 24 * 7

export interface UserSession {
  user: {
    id: string
    githubId: number
    username: string
    avatarUrl: string | null
  }
  expiresAt: number
}

function getSecret(): string {
  const config = useRuntimeConfig()
  return config.session.password || 'default-secret-change-me-please-in-production-123'
}

function sign(value: string, secret: string): string {
  return crypto
    .createHmac('sha256', secret)
    .update(value)
    .digest('base64url')
}

export function getUserSession(event: any): UserSession | null {
  const cookie = getCookie(event, COOKIE_NAME)
  if (!cookie) return null

  const secret = getSecret()
  const separatorIndex = cookie.lastIndexOf('.')
  if (separatorIndex === -1) return null

  const value = cookie.slice(0, separatorIndex)
  const signature = cookie.slice(separatorIndex + 1)

  const expectedSignature = sign(value, secret)
  if (signature !== expectedSignature) return null

  try {
    const session = JSON.parse(Buffer.from(value, 'base64url').toString('utf-8')) as UserSession
    if (session.expiresAt < Date.now()) {
      return null
    }
    return session
  } catch {
    return null
  }
}

export function setUserSession(event: any, session: Omit<UserSession, 'expiresAt'>): void {
  const secret = getSecret()
  const expiresAt = Date.now() + COOKIE_MAX_AGE * 1000
  const fullSession: UserSession = { ...session, expiresAt }

  const value = Buffer.from(JSON.stringify(fullSession)).toString('base64url')
  const signature = sign(value, secret)
  const cookieValue = `${value}.${signature}`

  setCookie(event, COOKIE_NAME, cookieValue, {
    maxAge: COOKIE_MAX_AGE,
    httpOnly: true,
    sameSite: 'lax',
    path: '/',
  })
}

export function clearUserSession(event: any): void {
  deleteCookie(event, COOKIE_NAME, { path: '/' })
}
