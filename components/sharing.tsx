'use client'
import { useEffect, useState } from 'react'
import { Check, Clock3, Copy, ExternalLink, MessageCircle, Share2 } from 'lucide-react'

export type Published = { id: string; path: string; url: string; expiresAt: string }
export function Countdown({ expiresAt }: { expiresAt: string }) {
  const [now, setNow] = useState<number>()
  useEffect(() => {
    const update = () => setNow(Date.now())
    const start = window.setTimeout(update, 0)
    const interval = window.setInterval(update, 1000)
    return () => { window.clearTimeout(start); window.clearInterval(interval) }
  }, [])
  if (now === undefined) return <span>Calculating remaining time…</span>
  const seconds = Math.max(0, Math.ceil((Date.parse(expiresAt) - now) / 1000))
  if (seconds === 0) return <span>Expired</span>
  const h = Math.floor(seconds / 3600)
  const m = Math.floor((seconds % 3600) / 60)
  const s = seconds % 60
  return <span suppressHydrationWarning>{h}h {String(m).padStart(2, '0')}m {String(s).padStart(2, '0')}s</span>
}
export function CopyLink({ url }: { url: string }) {
  const [state, setState] = useState<'ready' | 'copied' | 'manual'>('ready')
  async function copy() {
    const link = new URL(url, window.location.origin).href
    try { await navigator.clipboard.writeText(link); setState('copied') }
    catch { setState('manual') }
  }
  return <><button className="button button-outline" type="button" onClick={copy}>{state === 'copied' ? <Check size={15}/> : <Copy size={15}/>}
    {state === 'copied' ? 'Copied!' : 'Copy link'}</button>
    {state === 'manual' && <input aria-label="Share link to copy" readOnly value={new URL(url, window.location.origin).href} onFocus={e => e.target.select()}/>}</>
}
export default function ShareCard({ published, edited, onClose }: { published: Published; edited: boolean; onClose: () => void }) {
  const [qr, setQr] = useState('')
  const [status, setStatus] = useState('')
  useEffect(() => {
    let active = true
    void import('qrcode').then(({ default: qrCode }) => qrCode.toDataURL(published.url, { width: 260, margin: 2, errorCorrectionLevel: 'M' }))
      .then(url => { if (active) setQr(url) }).catch(() => { if (active) setStatus('The QR code could not be generated.') })
    return () => { active = false }
  }, [published.url])
  async function nativeShare() {
    if (!navigator.share) {
      try { await navigator.clipboard.writeText(published.url); setStatus('Link copied. Paste it into your preferred app.') }
      catch { setStatus('Select and copy the share link above.') }
      return
    }
    try { await navigator.share({ title: 'A birthday surprise', url: published.url }) }
    catch (error) { if (!(error instanceof DOMException && error.name === 'AbortError')) setStatus('Sharing was unavailable. Use Copy link instead.') }
  }
  return <section className="share-card editor-panel"><div>
    <p className="eyebrow"><Check size={16}/> {edited ? 'CHANGES SAVED' : 'SURPRISE PUBLISHED'}</p>
    <h2>{edited ? 'Your surprise is updated.' : 'Your gift is ready to send.'}</h2>
    <p>Anyone with this link can open the surprise until it expires.</p>
    <label>Share link<input readOnly value={published.url} onFocus={event => event.target.select()}/></label>
    <p className="share-countdown"><Clock3 size={17}/> <Countdown expiresAt={published.expiresAt}/> remaining</p>
    <div className="tool-row">
      <CopyLink url={published.url}/>
      <a className="button button-outline" target="_blank" rel="noopener noreferrer" href={`https://wa.me/?text=${encodeURIComponent(`A birthday surprise for you! ${published.url}`)}`}><MessageCircle size={15}/> WhatsApp</a>
      <button className="button button-outline" type="button" onClick={nativeShare}><Share2 size={15}/> Share</button>
      <a href={published.path} target="_blank" rel="noopener" className="button button-primary"><ExternalLink size={15}/> Open surprise</a>
      <button className="button button-outline" type="button" onClick={onClose}>{edited ? 'Return to management' : 'Create another surprise'}</button>
    </div>
    <p className="form-status" aria-live="polite">{status}</p>
  </div><div className="qr-wrap">{qr && <>
    {/* eslint-disable-next-line @next/next/no-img-element */}
    <img src={qr} width={180} height={180} alt="QR code for this birthday surprise"/>
    <a href={qr} download="wishwithme-qr.png" className="text-button">Download QR code</a>
  </>}</div></section>
}
