'use client'
import dynamic from 'next/dynamic'
import Link from 'next/link'
import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react'
import { ArrowLeft, ArrowUpRight, Eye, Gift, Images, LockKeyhole, Music2, Palette, PenLine, Sparkles, X } from 'lucide-react'
import { baseSchema, defaultTheme, getTemplate, imageRoles, templates, type BirthdayFields, type BirthdayView } from '@/lib/model'
import { CropDialog, safePhoto, UploadSlot, photoAccept, type CropTask, type DraftMedia } from './image-editor'
import { TemplateArt } from './template-art'
import type { Published } from './sharing'

const Recipient = dynamic(() => import('./recipient'), { loading: () => <div className="skeleton" aria-label="Loading preview"><span/></div> })
const ThemeEditor = dynamic(() => import('./theme-editor'), { loading: () => <p className="editor-panel">Loading theme studio…</p> })
const ShareCard = dynamic(() => import('./sharing'), { loading: () => <p className="editor-panel">Preparing your share options…</p> })
const tabs = [{ id: 'details', label: 'Details', icon: PenLine }, { id: 'photos', label: 'Photos', icon: Images }, { id: 'design', label: 'Design', icon: Sparkles }, { id: 'theme', label: 'RGB studio', icon: Palette }] as const
const photoRoles = imageRoles.filter(role => role.startsWith('photo-'))
const primarySlots = [{ role: 'cover', label: 'Profile photograph' }, { role: 'gift-photo', label: 'Gift box photograph' }, { role: 'background', label: 'Background image' }]
type Props = { initial: BirthdayFields; initialMedia?: Record<string, string>; edit?: { id: string; version: string }; duplicate?: string; ready: boolean }

export default function Creator({ initial, initialMedia, edit, duplicate, ready }: Props) {
  const [fields, setFields] = useState(initial)
  const [media, setMedia] = useState<Record<string, DraftMedia>>(() => Object.fromEntries(Object.entries(initialMedia ?? {}).map(([role, url]) => [role, { url }])))
  const [tab, setTab] = useState<(typeof tabs)[number]['id']>('details')
  const [queue, setQueue] = useState<CropTask[]>([])
  const [error, setError] = useState('')
  const [busy, setBusy] = useState('')
  const [published, setPublished] = useState<Published>()
  const [previewKey, setPreviewKey] = useState(0)
  const [popup, setPopup] = useState(false)
  const uploaded = useRef(new Map<File, { role: string; ref: string; created: number }>())
  const owned = useRef(new Set<string>())
  const channel = useRef<BroadcastChannel | null>(null)
  const task = queue[0]
  const preview = useMemo<BirthdayView>(() => {
    const assets = Object.fromEntries(Object.entries(media).map(([role, item]) => [role, item.url]))
    return {
      ...fields, name: fields.name || 'Birthday Star', sender: fields.sender || 'Someone who cares',
      id: '', schemaVersion: 1, createdAt: '', expiresAt: '', assets,
      photos: photoRoles.filter(role => assets[role]).map(role => assets[role]),
    }
  }, [fields, media])
  const imageCount = Object.keys(media).filter(role => role !== 'music').length
  useEffect(() => {
    const urls = owned.current
    return () => { channel.current?.close(); urls.forEach(url => URL.revokeObjectURL(url)) }
  }, [])
  useEffect(() => {
    const connection = channel.current
    if (!connection) return
    const send = () => connection.postMessage({ type: 'state', data: preview })
    connection.onmessage = event => { if (event.data?.type === 'ready') send() }
    send()
  }, [preview])
  function set<K extends keyof BirthdayFields>(key: K, value: BirthdayFields[K]) {
    setFields(old => ({ ...old, [key]: value }))
  }
  function chooseTemplate(id: string) {
    const template = getTemplate(id)
    setFields(old => ({ ...old, template: id, theme: defaultTheme(id), wrapping: template.wrap }))
    setPreviewKey(key => key + 1)
  }
  function files(items: File[], role?: string) {
    if (!items.length) return
    setError('')
    const invalid = items.some(file => !safePhoto(file))
    const supported = items.filter(safePhoto)
    const room = 10 - imageCount + Number(Boolean(role && media[role]))
    const free = role ? [role] : photoRoles.filter(slot => !media[slot])
    const maximum = Math.max(0, Math.min(room, free.length))
    if (invalid || supported.length > maximum) {
      setError(invalid ? 'Choose still JPEG, PNG, WebP or AVIF images under 35 MB.' : 'The 10-photo limit includes profile, gift and background photos.')
    }
    setQueue(supported.slice(0, maximum).map((file, index) => ({ file, role: free[index] })))
  }
  function saveCrop(item: DraftMedia) {
    owned.current.add(item.url)
    setMedia(old => ({ ...old, [task.role]: item }))
    setQueue(old => old.slice(1))
  }
  async function cropExisting(role: string) {
    const item = media[role]
    if (!item) return
    try {
      if (item.original) setQueue([{ role, file: item.original, settings: item.crop }])
      else {
        const response = await fetch(item.url, { cache: 'no-store' })
        if (!response.ok) throw new Error('The original photo is no longer available.')
        const blob = await response.blob()
        setQueue([{ role, file: new File([blob], 'photo.webp', { type: blob.type }) }])
      }
    } catch { setError('The photo could not be opened. Try replacing it.') }
  }
  function remove(role: string) {
    setMedia(old => Object.fromEntries(Object.entries(old).filter(([key]) => key !== role)))
  }
  function chooseMusic(file?: File) {
    if (!file) return
    if (!/\.mp3$/i.test(file.name) || file.size < 128 || file.size > 4_000_000) {
      setError('Choose an MP3 file up to 4 MB.')
      return
    }
    setError('')
    const mp3 = new File([file], file.name, { type: 'audio/mpeg' })
    const url = URL.createObjectURL(mp3)
    owned.current.add(url)
    setMedia(old => ({ ...old, music: { url, file: mp3 } }))
  }
  function fullPreview() {
    if (!window.BroadcastChannel || !window.crypto.randomUUID) {
      setError('Live full-screen preview requires a current browser and a secure site. The preview panel is available below.')
      return
    }
    channel.current?.close()
    const token = window.crypto.randomUUID()
    const next = new BroadcastChannel(`wishwithme-${token}`)
    channel.current = next
    next.onmessage = event => { if (event.data?.type === 'ready') next.postMessage({ type: 'state', data: preview }) }
    window.open(`/preview#${token}`, '_blank', 'noopener')
    setPopup(true)
  }
  async function publish(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (busy || task) return
    setError('')
    const parsed = baseSchema.safeParse(fields)
    if (!parsed.success) {
      setTab('details')
      setError(parsed.error.issues[0]?.message ?? 'Review your birthday details.')
      return
    }
    if (!ready) { setError('Connect a private Vercel Blob store to publish.'); return }
    try {
      const entries = Object.entries(media)
      const refs = []
      let n = 0
      for (const [role, item] of entries) {
        let ref = 'existing'
        if (item.file) {
          setBusy(`Uploading media ${++n}…`)
          const saved = uploaded.current.get(item.file)
          if (saved?.role === role && Date.now() - saved.created < 60 * 60_000) ref = saved.ref
          else {
            const response = await fetch(`/api/upload?role=${encodeURIComponent(role)}`, {
              method: 'POST', body: item.file, headers: { 'Content-Type': item.file.type },
            })
            const body = await response.json().catch(() => ({}))
            if (!response.ok) throw new Error(body.error || 'A file could not be uploaded.')
            ref = body.ref
            uploaded.current.set(item.file, { role, ref, created: Date.now() })
          }
        }
        refs.push({ role, ref })
      }
      setBusy(edit ? 'Saving changes…' : 'Publishing your surprise…')
      const response = await fetch('/api/publish', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...parsed.data, assets: refs, edit, duplicate }),
      })
      const result = await response.json().catch(() => ({}))
      if (!response.ok) {
        if (response.status === 422) uploaded.current.clear()
        throw new Error(result.error || 'Publishing was interrupted. Try again.')
      }
      setPublished(result)
      window.scrollTo({ top: 0, behavior: 'instant' })
    } catch (error) { setError(error instanceof Error ? error.message : 'Publishing was interrupted.') }
    finally { setBusy('') }
  }
  return <main className="shell studio-main">
    <div className="studio-heading"><div><Link href="/manage" className="text-button"><ArrowLeft size={15}/> My surprises</Link>
      <h1>{edit ? 'Edit your surprise.' : duplicate ? 'Make it yours again.' : 'Create a surprise.'}</h1>
      <p>{edit ? 'Your existing link and expiry time will stay the same.' : 'A personal birthday gift with a little magic in every detail.'}</p>
    </div><div className="private-note"><LockKeyhole size={16}/> Creator studio</div></div>
    {published ? <ShareCard published={published} edited={Boolean(edit)} onClose={() => window.location.assign(edit ? '/manage' : '/create')}/> :
      <div className="studio-grid">
        <form onSubmit={publish} noValidate>
          <div className="editor-tabs" aria-label="Creator sections">{tabs.map(({ id, label, icon: Icon }) => <button type="button" key={id}
            aria-pressed={tab === id} onClick={() => { setError(''); setTab(id) }}><Icon size={16}/>{label}</button>)}</div>
          <fieldset disabled={Boolean(busy)} className="creator-fields">
            {tab === 'details' && <section className="editor-panel"><h2>Who are we celebrating?</h2><p>Give your surprise a name and add the words that make it personal.</p>
              <div className="field-grid">
                <label>Birthday person’s name<input value={fields.name} onChange={e => set('name', e.target.value)} maxLength={70} placeholder="e.g. Amelia Chen" required/></label>
                <label>Nickname<input value={fields.nickname} onChange={e => set('nickname', e.target.value)} maxLength={50} placeholder="e.g. Sunshine"/></label>
                <label>Birthday date<input type="date" value={fields.birthday} onChange={e => set('birthday', e.target.value)}/></label>
                <label>Age (optional)<input type="number" min={0} max={130} value={fields.age ?? ''} onChange={e => set('age', e.target.value === '' ? null : Number(e.target.value))}/></label>
                <label>Your name<input value={fields.sender} onChange={e => set('sender', e.target.value)} maxLength={70} placeholder="How you sign the letter" required/></label>
                <label>Relationship<input value={fields.relationship} onChange={e => set('relationship', e.target.value)} maxLength={60} placeholder="e.g. Your best friend"/></label>
              </div>
              <label>Personal birthday message<textarea value={fields.message} onChange={e => set('message', e.target.value)} maxLength={3500} rows={5} placeholder="Write something only you could say…" required/></label>
              <label>Short birthday quote<input value={fields.quote} onChange={e => set('quote', e.target.value)} maxLength={250} placeholder="One line to remember"/></label>
              <label>Final message<textarea value={fields.finalMessage} onChange={e => set('finalMessage', e.target.value)} maxLength={800} rows={3} placeholder="Leave them with a smile"/></label>
            </section>}
            {tab === 'photos' && <section className="editor-panel"><h2>Photos and music</h2><p>Choose or drop up to ten photos across all slots. Photos are compressed and stripped of metadata.</p>
              <p className="media-count">{imageCount} / 10 photos</p>
              {primarySlots.map(({ label, role }) => <UploadSlot key={role} label={label} role={role} media={media[role]}
                onPick={items => files(items, role)} onRemove={() => remove(role)} onCrop={() => void cropExisting(role)}/>)}
              <h3>Memory gallery</h3>
              <label className="drop-zone" onDragOver={e => e.preventDefault()} onDrop={e => { e.preventDefault(); files(Array.from(e.dataTransfer.files)) }}>
                <Images size={22}/><span>Drop gallery photos here or browse</span><small>JPEG, PNG, WebP or AVIF</small>
                <input type="file" aria-label="Upload gallery photos" accept={photoAccept} multiple
                  onChange={e => { files(Array.from(e.target.files ?? [])); e.target.value = '' }}/></label>
              {photoRoles.filter(role => media[role]).map((role, index) => <UploadSlot key={role} label={`Gallery photo ${index + 1}`} role={role} media={media[role]}
                onPick={items => files(items, role)} onRemove={() => remove(role)} onCrop={() => void cropExisting(role)}/>)}
              <h3>Background music <small>Optional</small></h3>
              <p>Use an MP3 you’re authorized to share, up to 4 MB. It starts after the recipient taps the gift.</p>
              <div className="tool-row"><label className="button button-outline file-button"><Music2 size={16}/>{media.music ? 'Replace MP3' : 'Choose MP3'}
                <input type="file" accept=".mp3,audio/mpeg" aria-label="Upload background music" onChange={e => { chooseMusic(e.target.files?.[0]); e.target.value = '' }}/></label>
                {media.music && <button type="button" className="text-button" onClick={() => remove('music')}><X size={15}/> Remove music</button>}</div>
              {media.music && <audio className="studio-audio" src={media.music.url} controls preload="none"/>}
            </section>}
            {tab === 'design' && <section className="editor-panel"><h2>Choose their world.</h2><p>Each template includes its own composition, typography, wrapping and motion. Choosing one loads its default theme.</p>
              <div className="editor-templates">{templates.map(t => <button key={t.id} type="button" aria-pressed={fields.template === t.id}
                onClick={() => chooseTemplate(t.id)}><TemplateArt id={t.id}/><span>{t.name}</span></button>)}</div>
              <div className="field-grid design-options"><label>Gift wrapping<select value={fields.wrapping} onChange={e => set('wrapping', e.target.value as BirthdayFields['wrapping'])}>
                <option value="satin">Satin ribbon</option><option value="foil">Metallic foil</option><option value="glass">Frosted glass</option><option value="paper">Patterned paper</option>
              </select></label><label className="checkbox-field"><input type="checkbox" checked={fields.downloadCard} onChange={e => set('downloadCard', e.target.checked)}/> Offer a downloadable birthday card</label></div>
            </section>}
            {tab === 'theme' && <ThemeEditor theme={fields.theme} template={fields.template} setTheme={theme => set('theme', theme)}/>}
          </fieldset>
          <div className="publish-panel">
            {!ready && <p className="form-error">Private Vercel Blob storage needs to be connected before you can publish.</p>}
            {error && <p className="form-error" role="alert">{error}</p>}
            <p><LockKeyhole size={15}/> Anyone with your link can view the surprise for 48 hours.</p>
            <button className="button button-primary" type="submit" disabled={Boolean(busy) || Boolean(task)}><Gift size={17}/>{busy || (edit ? 'Save changes' : 'Publish surprise')}<ArrowUpRight size={16}/></button>
          </div>
        </form>
        <aside className="preview-column" aria-label="Live preview">
          <div className="preview-top"><h2><Eye size={17}/> Live preview</h2><button className="text-button" type="button" onClick={fullPreview}>Full screen <ArrowUpRight size={14}/></button></div>
          {popup && <p className="form-status">Full-screen preview opens in a new tab and follows this draft while the creator stays open.</p>}
          <div className="preview-frame"><Recipient key={previewKey} data={preview} embedded/></div>
        </aside>
      </div>}
    {task && <CropDialog key={task.role} task={task} onDone={saveCrop} onSkip={() => setQueue(old => old.slice(1))}/>}
  </main>
}
