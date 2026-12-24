import { AppError, fail, noStore, signedExpiry } from '@/lib/access'
import { roleSchema } from '@/lib/model'
import { readMedia, typeFor } from '@/lib/storage'

export const dynamic = 'force-dynamic'
export async function GET(request: Request, { params }: { params: Promise<{ id: string; role: string }> }) {
  try {
    const { id, role } = await params
    if (!roleSchema.safeParse(role).success) throw new AppError(404, 'Media not found.')
    const result = await readMedia(id, role)
    const headers = new Headers({ ...noStore, 'Content-Type': typeFor(role), 'Content-Disposition': 'inline' })
    if (role === 'music') {
      headers.set('Accept-Ranges', 'bytes')
      const range = request.headers.get('range')
      if (range) {
        const buffer = await new Response(result.stream).arrayBuffer()
        const expiry = signedExpiry(id)
        if (expiry !== null && Date.now() >= expiry) throw new AppError(410, 'This birthday surprise has completed its journey.')
        const match = /^bytes=(\d*)-(\d*)$/.exec(range)
        const size = buffer.byteLength
        const start = match?.[1] ? Number(match[1]) : Math.max(0, size - Number(match?.[2]))
        const end = match?.[1] && match[2] ? Math.min(size - 1, Number(match[2])) : size - 1
        if (!match || (!match[1] && !match[2]) || !Number.isSafeInteger(start) || start > end || start >= size) {
          headers.set('Content-Range', `bytes */${size}`)
          return new Response(null, { status: 416, headers })
        }
        headers.set('Content-Range', `bytes ${start}-${end}/${size}`)
        headers.set('Content-Length', String(end - start + 1))
        return new Response(buffer.slice(start, end + 1), { status: 206, headers })
      }
    }
    headers.set('Content-Length', String(result.blob.size))
    return new Response(result.stream, { headers })
  } catch (error) { return fail(error) }
}
