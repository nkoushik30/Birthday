'use client'
import { useEffect, useState } from 'react'
import Link from 'next/link'
import { ArrowLeft, Sparkles } from 'lucide-react'
import type { BirthdayView } from '@/lib/model'
import Recipient from './recipient'

export default function LivePreview({ demo }: { demo: BirthdayView }) {
  const [live, setLive] = useState<BirthdayView>()
  const [waiting, setWaiting] = useState(false)
  const [lost, setLost] = useState(false)
  useEffect(() => {
    const token = window.location.hash.slice(1)
    if (!/^[\da-f-]{36}$/i.test(token) || !window.BroadcastChannel) return
    const channel = new BroadcastChannel(`wishwithme-${token}`)
    const start = window.setTimeout(() => setWaiting(true), 0)
    const timer = window.setTimeout(() => setLost(true), 4500)
    channel.onmessage = event => {
      if (event.data?.type === 'state') {
        setLive(event.data.data)
        setWaiting(false)
        setLost(false)
        window.clearTimeout(timer)
      }
    }
    channel.postMessage({ type: 'ready' })
    return () => { channel.close(); window.clearTimeout(timer); window.clearTimeout(start) }
  }, [])
  if (waiting && !live) return <main className="status-page"><div><Sparkles size={38}/><h1>{lost ? 'Draft unavailable.' : 'Opening your live preview.'}</h1>
    <p>{lost ? 'Keep the creator open and launch the preview again.' : 'Connecting to the creator tab…'}</p></div></main>
  return <main><div className="preview-banner"><Link href={live ? '/create' : '/#templates'}><ArrowLeft size={15}/>{live ? 'Creator' : 'Templates'}</Link><span>{live ? 'LIVE DRAFT' : 'SAMPLE SURPRISE'}</span><Link href="/create">Create yours <Sparkles size={15}/></Link></div>
    <Recipient key={live?.template ?? demo.template} data={live ?? demo}/></main>
}
