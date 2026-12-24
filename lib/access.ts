import { createHash, createHmac, randomBytes, timingSafeEqual } from 'node:crypto'
import { birthdayId } from './model'

export const SESSION = 'wishwithme_session'
export const SESSION_SECONDS = 8 * 60 * 60
export const LIFETIME = 48 * 60 * 60 * 1000
export const isExpired = (expiresAt: string, now = Date.now()) => now >= Date.parse(expiresAt)
export const randomId = () => randomBytes(18).toString('base64url')
export const noStore = {
  'Cache-Control': 'private, no-store, max-age=0, must-revalidate',
  'CDN-Cache-Control': 'no-store',
  'Vercel-CDN-Cache-Control': 'no-store',
  'X-Robots-Tag': 'noindex, nofollow, noarchive',
}
export function equal(a: string, b: string) {
  const digest = (s: string) => createHash('sha256').update(s).digest()
  return timingSafeEqual(digest(a), digest(b))
}
const secret = () => (process.env.SESSION_SECRET?.length ?? 0) >= 32 ? process.env.SESSION_SECRET : undefined
function sign(namespace: string, value: string) {
  const key = secret()
  if (!key) throw new Error('SESSION_SECRET must be at least 32 characters.')
  return createHmac('sha256', key).update(namespace + ':' + value).digest('base64url')
}
export function newBirthdayId(key: string, createdAt: number) {
  const core = key + '.' + createdAt.toString(36)
  return core + '.' + sign('birthday', core).slice(0, 22)
}
export function signedExpiry(id: string) {
  if (!birthdayId.test(id) || !secret()) return null
  const [key, stamp, signature] = id.split('.')
  if (!equal(signature, sign('birthday', key + '.' + stamp).slice(0, 22))) return null
  return Number.parseInt(stamp, 36) + LIFETIME
}
export function createSession(now = Date.now()) {
  const value = `${now + SESSION_SECONDS * 1000}.${randomId()}`
  return value + '.' + sign('admin', value)
}
export function validSession(token?: string, now = Date.now()) {
  if (!token || !secret() || !/^\d{13}\.[A-Za-z0-9_-]{24}\.[A-Za-z0-9_-]{43}$/.test(token)) return false
  const [expiry, nonce, signature] = token.split('.')
  return Number(expiry) > now && equal(signature, sign('admin', `${expiry}.${nonce}`))
}
export const cookieOptions = {
  httpOnly: true, secure: process.env.NODE_ENV === 'production',
  sameSite: 'lax' as const, path: '/', maxAge: SESSION_SECONDS,
}

export class AppError extends Error {
  constructor(public status: number, message: string) { super(message) }
}
export function fail(error: unknown) {
  if (error instanceof AppError) return Response.json({ error: error.message }, { status: error.status, headers: noStore })
  // Provider exceptions can include object paths. Log only the class name.
  console.error('WishWithMe operation failed:', error instanceof Error ? error.name : typeof error)
  return Response.json({ error: 'Storage or service is temporarily unavailable. Please try again.' }, { status: 503, headers: noStore })
}
export async function jsonBody(request: Request, max = 60_000) {
  if (!request.headers.get('content-type')?.toLowerCase().startsWith('application/json')) throw new AppError(415, 'Send application/json.')
  if (Number(request.headers.get('content-length')) > max) throw new AppError(413, 'Request is too large.')
  const reader = request.body?.getReader()
  if (!reader) throw new AppError(400, 'Request body is required.')
  const decoder = new TextDecoder()
  let size = 0
  let body = ''
  while (true) {
    const { value, done } = await reader.read()
    if (done) break
    size += value.byteLength
    if (size > max) {
      await reader.cancel()
      throw new AppError(413, 'Request is too large.')
    }
    body += decoder.decode(value, { stream: true })
  }
  try { return JSON.parse(body + decoder.decode()) as unknown }
  catch { throw new AppError(400, 'Invalid JSON.') }
}

export function allowedOrigins(url: string) {
  const current = new URL(url)
  const local = !process.env.VERCEL && ['localhost', '127.0.0.1', '[::1]'].includes(current.hostname)
  const configured = [
    process.env.APP_ORIGIN, local ? current.origin : undefined,
    ...[process.env.VERCEL_URL, process.env.VERCEL_BRANCH_URL, process.env.VERCEL_PROJECT_PRODUCTION_URL,
      process.env.CODEX_PREVIEW_HOST].filter(Boolean).map(host => `https://${host}`),
  ]
  return new Set(configured.filter((origin): origin is string => Boolean(origin)).map(origin => new URL(origin).origin))
}
export function requireOrigin(request: Request) {
  const origin = request.headers.get('origin')
  if (!origin || !allowedOrigins(request.url).has(origin)) throw new AppError(403, 'Request origin is not allowed.')
}
const attempts = new Map<string, { count: number; until: number }>()
export function throttle(request: Request, action: string, budget: number, window = 60_000) {
  const ip = process.env.VERCEL ? request.headers.get('x-vercel-forwarded-for')?.split(',')[0]?.trim() : 'local'
  const key = `${action}:${ip ?? 'unknown'}`
  const now = Date.now()
  const previous = attempts.get(key)
  if (previous && previous.until > now) {
    if (previous.count >= budget) throw new AppError(429, 'Too many requests. Try again in a moment.')
    previous.count++
    return
  }
  for (const [id, value] of attempts) {
    if (value.until <= now || attempts.size >= 4000) attempts.delete(id)
    if (attempts.size < 4000 && value.until > now) break
  }
  attempts.set(key, { count: 1, until: now + window })
}
