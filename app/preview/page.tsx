import type { Metadata } from 'next'
import LivePreview from '@/components/live-preview'
import { defaultTheme, getTemplate, sample } from '@/lib/model'
export const metadata: Metadata = { title: 'Birthday preview', robots: { index: false, follow: false } }
export default async function PreviewPage({ searchParams }: { searchParams: Promise<{ template?: string }> }) {
  const { template } = await searchParams
  const selected = getTemplate(typeof template === 'string' ? template : sample.template)
  return <LivePreview demo={{ ...sample, template: selected.id, theme: defaultTheme(selected.id), wrapping: selected.wrap }}/>
}
