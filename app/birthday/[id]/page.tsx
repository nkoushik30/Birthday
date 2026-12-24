import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import Link from 'next/link'
import { Sparkles } from 'lucide-react'
import Recipient from '@/components/recipient'
import { AppError } from '@/lib/access'
import { toView } from '@/lib/model'
import { activeBirthday } from '@/lib/storage'

export const dynamic = 'force-dynamic'
export const metadata: Metadata = {
  title: 'A birthday surprise',
  description: 'Someone has a birthday surprise for you.',
  robots: { index: false, follow: false, noarchive: true },
}
export default async function BirthdayPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const entry = await activeBirthday(id).catch((error: unknown) => {
    if (error instanceof AppError && error.status === 404) notFound()
    if (error instanceof AppError && error.status === 410) return null
    throw error
  })
  if (!entry) return <main className="status-page"><div><Sparkles size={42}/>
      <h1>A birthday remembered.</h1><p>This birthday surprise has completed its journey. The memories remain forever.</p>
      <Link className="button button-outline" href="/">Back to WishWithMe</Link></div></main>
  return <main><Recipient data={toView(entry.config)}/></main>
}
