import { NextRequest, NextResponse } from 'next/server'
import { noStore, signedExpiry } from '@/lib/access'
import { birthdayId } from '@/lib/model'

export const expiredMessage = 'This birthday surprise has completed its journey. The memories remain forever.'
export function proxy(request: NextRequest) {
  const id = request.nextUrl.pathname.split('/')[2] ?? ''
  const expiry = birthdayId.test(id) ? signedExpiry(id) : null
  if (expiry !== null && Date.now() >= expiry) {
    return new Response(`<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="robots" content="noindex,nofollow,noarchive"><title>A birthday remembered · WishWithMe</title><link rel="stylesheet" href="/expired.css"></head><body><main><span aria-hidden="true">✧</span><p>WISHWITHME</p><h1>A birthday remembered.</h1><p>${expiredMessage}</p><a href="/">Back to WishWithMe</a></main></body></html>`, {
      status: 410, headers: { ...noStore, 'Content-Type': 'text/html; charset=utf-8' },
    })
  }
  const response = NextResponse.next()
  for (const [key, value] of Object.entries(noStore)) response.headers.set(key, value)
  return response
}
export const config = { matcher: '/birthday/:id' }
