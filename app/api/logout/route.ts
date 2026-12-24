import { NextResponse } from 'next/server'
import { cookieOptions, fail, noStore, requireOrigin, SESSION } from '@/lib/access'
export async function POST(request: Request) {
  try {
    requireOrigin(request)
    const response = NextResponse.json({ ok: true }, { headers: noStore })
    response.cookies.set(SESSION, '', { ...cookieOptions, maxAge: 0 })
    return response
  } catch (error) { return fail(error) }
}
