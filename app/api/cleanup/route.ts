import { AppError, equal, fail, noStore } from '@/lib/access'
import { cleanup } from '@/lib/storage'
export const dynamic = 'force-dynamic'
export const maxDuration = 180
export async function GET(request: Request) {
  try {
    const secret = process.env.CRON_SECRET
    if (!secret || secret.length < 16 || !equal(request.headers.get('authorization') ?? '', `Bearer ${secret}`)) {
      throw new AppError(401, 'Unauthorized.')
    }
    return Response.json(await cleanup(), { headers: noStore })
  } catch (error) { return fail(error) }
}
