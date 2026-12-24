import { AppError, jsonBody, noStore, requireOrigin, throttle } from '@/lib/access'
import { requireAdmin } from '@/lib/admin'
import { publishSchema } from '@/lib/model'
import { publishBirthday } from '@/lib/storage'
import { storageFailure } from '@/lib/storage-errors'

export const maxDuration = 60
export async function POST(request: Request) {
  try {
    requireOrigin(request)
    await requireAdmin()
    throttle(request, 'publish', 15)
    const parsed = publishSchema.safeParse(await jsonBody(request))
    if (!parsed.success) throw new AppError(422, parsed.error.issues[0]?.message ?? 'Check your birthday details.')
    const saved = await publishBirthday(parsed.data)
    const shareOrigin = process.env.APP_ORIGIN || request.headers.get('origin')!
    const path = `/birthday/${saved.id}`
    return Response.json({
      id: saved.id, path, url: new URL(path, shareOrigin).href, expiresAt: saved.expiresAt,
    }, { status: parsed.data.edit ? 200 : 201, headers: noStore })
  } catch (error) { return storageFailure(error) }
}
