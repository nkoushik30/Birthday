import { cookies } from 'next/headers'
import { redirect } from 'next/navigation'
import { AppError, SESSION, validSession } from './access'
export async function signedIn() { return validSession((await cookies()).get(SESSION)?.value) }
export async function requireAdmin() {
  if (!await signedIn()) throw new AppError(401, 'Sign in to continue.')
}
export async function protect(next: string) {
  if (!await signedIn()) redirect(`/login?next=${encodeURIComponent(next)}`)
}
