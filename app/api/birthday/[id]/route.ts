import { fail, noStore } from '@/lib/access'
import { toView } from '@/lib/model'
import { activeBirthday } from '@/lib/storage'
export const dynamic = 'force-dynamic'
export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params
    const { config } = await activeBirthday(id)
    return Response.json(toView(config), { headers: noStore })
  } catch (error) { return fail(error) }
}
