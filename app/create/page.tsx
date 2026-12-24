import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { SiteNav } from '@/components/brand'
import Creator from '@/components/creator'
import { isExpired } from '@/lib/access'
import { protect } from '@/lib/admin'
import { baseSchema, newFields, toView } from '@/lib/model'
import { loadBirthday, storageReady } from '@/lib/storage'
export const metadata: Metadata = { title: 'Create a surprise', robots: { index: false, follow: false } }
export const dynamic = 'force-dynamic'

export default async function CreatePage({ searchParams }: { searchParams: Promise<{ edit?: string; duplicate?: string; template?: string }> }) {
  const search = await searchParams
  const edit = typeof search.edit === 'string' ? search.edit : undefined
  const duplicate = typeof search.duplicate === 'string' ? search.duplicate : undefined
  const sourceId = edit ?? duplicate
  const sanitized = new URLSearchParams()
  if (edit) sanitized.set('edit', edit)
  else if (duplicate) sanitized.set('duplicate', duplicate)
  else if (typeof search.template === 'string') sanitized.set('template', search.template)
  await protect('/create' + (sanitized.size ? '?' + sanitized.toString() : ''))
  const entry = sourceId ? await loadBirthday(sourceId) : null
  if (sourceId && (!entry || isExpired(entry.config.expiresAt))) notFound()
  const initial = entry ? baseSchema.strip().parse(entry.config) : newFields(typeof search.template === 'string' ? search.template : undefined)
  return <><SiteNav studio/><Creator
    initial={initial} initialMedia={entry ? toView(entry.config).assets : undefined}
    edit={edit && entry ? { id: edit, version: entry.etag } : undefined} duplicate={!edit ? duplicate : undefined}
    ready={storageReady()}/></>
}
