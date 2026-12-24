'use client'
import Link from 'next/link'
import { CloudOff, RefreshCw } from 'lucide-react'
export default function ErrorPage({ reset }: { reset: () => void }) {
  return <main className="status-page"><div><CloudOff size={46}/><h1>Something interrupted the surprise.</h1>
    <p>Give it another try in a moment.</p><div className="tool-row justify-center"><button type="button" className="button button-primary" onClick={reset}><RefreshCw size={16}/> Try again</button>
      <Link href="/" className="button button-outline">Back home</Link></div></div></main>
}
