import type { Metadata } from 'next'
import Link from 'next/link'
import { Gift } from 'lucide-react'
import { SiteNav } from '@/components/brand'
import Management from '@/components/management'
import { protect } from '@/lib/admin'
import { toView } from '@/lib/model'
import { listBirthdays, storageReady } from '@/lib/storage'
export const metadata: Metadata = { title: 'Manage surprises', robots: { index: false, follow: false } }
export const dynamic = 'force-dynamic'
export default async function ManagePage() {
  await protect('/manage')
  const items = (await listBirthdays()).map(toView)
  return <><SiteNav studio/><main className="shell studio-main"><div className="studio-heading"><div>
    <p className="eyebrow"><Gift size={15}/> YOUR STUDIO</p><h1>My surprises.</h1><p>See which gifts are still active and manage your share links.</p>
  </div><Link href="/create" className="button button-primary"><Gift size={16}/> Create a surprise</Link></div>
    {!storageReady() && <p className="form-error">Connect a private Vercel Blob store to manage published surprises.</p>}
    <Management items={items}/></main></>
}
