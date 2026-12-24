import { AppError, noStore, requireOrigin, throttle } from '@/lib/access'
import { requireAdmin } from '@/lib/admin'
import { roleSchema } from '@/lib/model'
import { stage, storageReady } from '@/lib/storage'
import { storageFailure } from '@/lib/storage-errors'
import { MAX_UPLOAD, sanitizePhoto, validateMusic } from '@/lib/uploads'

export const maxDuration = 30
export async function POST(request: Request) {
  try {
    requireOrigin(request)
    await requireAdmin()
    throttle(request, 'upload', 45)
    if (!storageReady()) throw new AppError(503, 'Connect MongoDB Atlas before uploading.')
    const role = roleSchema.safeParse(new URL(request.url).searchParams.get('role'))
    if (!role.success) throw new AppError(400, 'Choose a valid media slot.')
    const mime = request.headers.get('content-type') ?? ''
    const allowed = role.data === 'music' ? ['audio/mpeg', 'audio/mp3'] : ['image/jpeg', 'image/png', 'image/webp', 'image/avif']
    if (!allowed.includes(mime)) throw new AppError(415, 'Unsupported upload format.')
    if (Number(request.headers.get('content-length')) > MAX_UPLOAD) throw new AppError(413, 'Each upload must be at most 4 MB.')
    const reader = request.body?.getReader()
    if (!reader) throw new AppError(400, 'Choose a file to upload.')
    const chunks: Uint8Array<ArrayBuffer>[] = []
    let size = 0
    while (true) {
      const { value, done } = await reader.read()
      if (done) break
      size += value.byteLength
      if (size > MAX_UPLOAD) {
        await reader.cancel()
        throw new AppError(413, 'Each upload must be at most 4 MB.')
      }
      chunks.push(Uint8Array.from(value))
    }
    if (size === 0) throw new AppError(400, 'The uploaded file is empty.')
    const file = new File(chunks, 'upload', { type: mime })
    const bytes = await (role.data === 'music' ? validateMusic(file) : sanitizePhoto(file))
    return Response.json({ ref: await stage(role.data, bytes) }, { status: 201, headers: noStore })
  } catch (error) { return storageFailure(error) }
}
