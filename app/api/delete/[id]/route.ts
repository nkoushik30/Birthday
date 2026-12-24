import { fail, noStore, requireOrigin, throttle } from '@/lib/access'
import { requireAdmin } from '@/lib/admin'
import { deleteBirthday } from '@/lib/storage'
export async function DELETE(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    requireOrigin(request)
    await requireAdmin()
    throttle(request, 'delete', 20)
    await deleteBirthday((await params).id)
    return new Response(null, { status: 204, headers: noStore })
  } catch (error) { return fail(error) }
}
