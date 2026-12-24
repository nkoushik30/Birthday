import { NextResponse } from 'next/server'
import { z } from 'zod'
import { AppError, cookieOptions, createSession, equal, fail, jsonBody, noStore, requireOrigin, SESSION, throttle } from '@/lib/access'

export async function POST(request: Request) {
  try {
    requireOrigin(request)
    throttle(request, 'login', 8, 5 * 60_000)
    const body = z.object({ password: z.string().max(512) }).safeParse(await jsonBody(request, 4000))
    const password = process.env.ADMIN_PASSWORD
    if (!password || password.length < 12 || (process.env.SESSION_SECRET?.length ?? 0) < 32) {
      throw new AppError(503, 'Creator access is not configured. Set the administrator password and session secret.')
    }
    if (!body.success || !equal(body.data.password, password)) throw new AppError(401, 'That password did not match.')
    const response = NextResponse.json({ ok: true }, { headers: noStore })
    response.cookies.set(SESSION, createSession(), cookieOptions)
    return response
  } catch (error) { return fail(error) }
}
