import type { Metadata } from 'next'
import { redirect } from 'next/navigation'
import { SiteNav } from '@/components/brand'
import LoginForm from '@/components/login-form'
import { signedIn } from '@/lib/admin'
export const metadata: Metadata = { title: 'Creator sign-in', robots: { index: false, follow: false } }
export default async function LoginPage({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const { next } = await searchParams
  const destination = typeof next === 'string' && /^\/(create|manage)(\?[\w.=&%-]+)?$/.test(next) ? next : '/create'
  if (await signedIn()) redirect(destination)
  return <><SiteNav studio/><main className="shell login-main"><LoginForm destination={destination}/></main></>
}
