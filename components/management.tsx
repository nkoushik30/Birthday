'use client'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useEffect, useRef, useState } from 'react'
import { ArrowUpRight, CopyPlus, Gift, LogOut, Pencil, Trash2, X } from 'lucide-react'
import { getTemplate, type BirthdayView } from '@/lib/model'
import { CopyLink, Countdown } from './sharing'
import { TemplateArt } from './template-art'

export default function Management({ items }: { items: BirthdayView[] }) {
  const [target, setTarget] = useState<BirthdayView>()
  const [gone, setGone] = useState<string[]>([])
  const [message, setMessage] = useState('')
  const [busy, setBusy] = useState(false)
  const [now, setNow] = useState<number>()
  const router = useRouter()
  const dialog = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const update = () => setNow(Date.now())
    const start = window.setTimeout(update, 0)
    const timer = window.setInterval(update, 1000)
    return () => { window.clearTimeout(start); window.clearInterval(timer) }
  }, [])
  function confirm(item: BirthdayView) {
    setTarget(item)
    setMessage('')
    dialog.current?.showModal()
  }
  async function destroy() {
    if (!target) return
    setBusy(true)
    setMessage('')
    try {
      const res = await fetch(`/api/delete/${target.id}`, { method: 'DELETE' })
      if (!res.ok) throw new Error((await res.json()).error || 'Delete failed.')
      setGone(list => [...list, target.id])
      dialog.current?.close()
      router.refresh()
    } catch (error) { setMessage(error instanceof Error ? error.message : 'Delete failed.') }
    finally { setBusy(false) }
  }
  async function logout() {
    try {
      const response = await fetch('/api/logout', { method: 'POST' })
      if (!response.ok) throw new Error('Sign-out failed. Please try again.')
      router.push('/')
    } catch { setMessage('Sign-out failed. Please try again.') }
  }
  const visible = items.filter(item => !gone.includes(item.id))
  return <>
    <div className="manage-bar"><strong>{visible.length} {visible.length === 1 ? 'surprise' : 'surprises'}</strong>
      <button className="text-button" type="button" onClick={logout}><LogOut size={16}/> Sign out</button></div>
    {message && !target && <p className="form-error" role="alert">{message}</p>}
    {visible.length ? <div className="manage-grid">{visible.map(item => {
      const active = now === undefined || now < Date.parse(item.expiresAt)
      const path = `/birthday/${item.id}`
      return <article key={item.id} className="manage-card">
        <div className="manage-art">{active && item.assets.cover
          // eslint-disable-next-line @next/next/no-img-element
          ? <img src={item.assets.cover} alt="" loading="lazy"/>
          : <TemplateArt id={item.template}/>}</div>
        <div className="manage-info"><div className="manage-title"><h2>{item.name}</h2><span className={`manage-state ${active ? 'active' : ''}`}>{active ? 'Active' : 'Expired'}</span></div>
          <p>{getTemplate(item.template).name}</p>
          <dl><div><dt>Published</dt><dd><time dateTime={item.createdAt}>{new Date(item.createdAt).toISOString().slice(0, 16).replace('T', ' ')} UTC</time></dd></div>
            <div><dt>Expires</dt><dd><time dateTime={item.expiresAt}>{new Date(item.expiresAt).toISOString().slice(0, 16).replace('T', ' ')} UTC</time></dd></div>
            <div><dt>Remaining</dt><dd><Countdown expiresAt={item.expiresAt}/></dd></div></dl>
          <div className="tool-row">{active && <>
            <CopyLink url={path}/><Link className="button button-outline" href={path} target="_blank" rel="noopener">Preview <ArrowUpRight size={15}/></Link>
            <Link className="button button-outline" href={`/create?edit=${item.id}`}><Pencil size={15}/> Edit</Link>
            <Link className="button button-outline" href={`/create?duplicate=${item.id}`}><CopyPlus size={15}/> Duplicate</Link>
          </>}<button className="button button-outline delete-button" type="button" onClick={() => confirm(item)}><Trash2 size={15}/> Delete</button></div>
        </div></article>
    })}</div> : <div className="editor-panel empty-state"><Gift size={36}/><h2>No published surprises yet.</h2><p>Published gifts will appear here until they are cleaned up or deleted.</p>
      <Link className="button button-primary" href="/create">Make your first surprise <ArrowUpRight size={16}/></Link></div>}
    <dialog ref={dialog} className="studio-dialog" aria-labelledby="delete-title" onClose={() => setTarget(undefined)} onCancel={event => { if (busy) event.preventDefault() }}>
      <div className="dialog-head"><h2 id="delete-title">Delete this surprise?</h2><button type="button" className="icon-button" disabled={busy} onClick={() => dialog.current?.close()} aria-label="Close"><X size={20}/></button></div>
      <p>The link for {target?.name} will stop working immediately. The photos and configuration will be removed.</p>
      {message && <p className="form-error" role="alert">{message}</p>}
      <div className="tool-row"><button className="button button-outline" type="button" disabled={busy} onClick={() => dialog.current?.close()}>Cancel</button>
        <button className="button button-primary" type="button" disabled={busy} onClick={destroy}>{busy ? 'Deleting…' : 'Delete surprise'}</button></div>
    </dialog>
  </>
}
