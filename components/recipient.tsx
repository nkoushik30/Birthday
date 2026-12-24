'use client'

import { useEffect, useRef, useState, type CSSProperties, type PointerEvent } from 'react'
import Link from 'next/link'
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion'
import { ArrowDown, ArrowLeft, ArrowRight, CakeSlice, Download, Gift, Heart, Maximize2, RotateCcw, Sparkles, Volume2, VolumeX, X } from 'lucide-react'
import { getTemplate, themeStyle, toHex, type BirthdayView } from '@/lib/model'
import { Brand } from './brand'

const expiredMessage = 'This birthday surprise has completed its journey. The memories remain forever.'
const letterSegmenter = typeof Intl.Segmenter === 'function' ? new Intl.Segmenter(undefined, { granularity: 'grapheme' }) : null
type Phase = 'closed' | 'opening' | 'open'

function ArtImage({ src, alt, className = '', eager = false }: { src: string; alt: string; className?: string; eager?: boolean }) {
  // Private media must use the expiry-checked original URL directly.
  // eslint-disable-next-line @next/next/no-img-element
  return <img src={src} alt={alt} className={className} loading={eager ? 'eager' : 'lazy'} decoding="async"/>
}

function Particles({ density, effect }: { density: number; effect: string }) {
  return <div className={`party-particles effect-${effect}`} aria-hidden="true">
    {Array.from({ length: density }, (_, i) => <i key={i} style={{
      '--px': `${(i * 47 + 11) % 100}%`, '--py': `${(i * 67 + 5) % 99}%`,
      '--size': `${2 + (i * 7 % 6)}px`, '--delay': `-${i % 9}s`, '--float': `${6 + (i % 7)}s`,
    } as CSSProperties}/>)}
  </div>
}

function GiftBox({ phase, name, wrap, photo, onOpen }: {
  phase: Phase; name: string; wrap: string; photo?: string; onOpen: () => void;
}) {
  const reduced = useReducedMotion()
  const shape = useRef<HTMLButtonElement>(null)
  function tilt(event: PointerEvent<HTMLButtonElement>) {
    if (reduced || event.pointerType === 'touch' || phase !== 'closed') return
    const bounds = event.currentTarget.getBoundingClientRect()
    shape.current?.style.setProperty('--rx', `${(0.5 - (event.clientY - bounds.top) / bounds.height) * 20}deg`)
    shape.current?.style.setProperty('--ry', `${((event.clientX - bounds.left) / bounds.width - 0.5) * 22}deg`)
  }
  const reset = () => { shape.current?.style.removeProperty('--rx'); shape.current?.style.removeProperty('--ry') }
  return <div className={`gift-scene ${phase} wrap-${wrap}`}>
    <div className="gift-floor"/>
    <button type="button" ref={shape} className="gift-trigger" onPointerMove={tilt} onPointerLeave={reset}
      aria-disabled={phase !== 'closed'} onClick={() => { if (phase === 'closed') { reset(); onOpen() } }} aria-label="Open birthday gift">
      <span className="gift-object" aria-hidden="true">
        <span className="gift-beam"/>
        <span className="gift-photo">{photo ? <ArtImage src={photo} alt="" eager/> : <Sparkles size={57} strokeWidth={1.15}/>}</span>
        <span className="gift-case"><i className="gift-front"/><i className="gift-side"/><i className="gift-low-ribbon"/></span>
        <span className="gift-lid"><i className="lid-top"/><i className="lid-front"/><i className="lid-side"/>
          <i className="lid-ribbon"/><i className="gift-bow"><b/><b/><b/><b/></i></span>
        <span className="gift-tag">For {name}</span>
      </span>
    </button>
    {phase === 'closed' && <span className="gift-tap"><Gift size={15}/> Tap the gift to unwrap</span>}
  </div>
}

function Gallery({ photos }: { photos: string[] }) {
  const [index, setIndex] = useState(0)
  const dialog = useRef<HTMLDialogElement>(null)
  const current = photos[index]
  const advance = (by: number) => setIndex(old => (old + by + photos.length) % photos.length)
  return <section className="party-section party-gallery" id="memories" aria-labelledby="memory-title">
    <p className="party-kicker">THE GOOD TIMES</p><h2 id="memory-title">A few favorites.</h2>
    <div className="gallery-main">
      <button type="button" className="photo-frame" onClick={() => dialog.current?.showModal()} aria-label="Open photo full screen">
        <ArtImage src={current} alt={`Birthday memory ${index + 1}`}/><Maximize2 size={18} aria-hidden="true"/>
      </button>
      {photos.length > 1 && <div className="gallery-nav">
        <button className="party-icon" type="button" onClick={() => advance(-1)} aria-label="Previous photo"><ArrowLeft size={18}/></button>
        <span aria-live="polite">{index + 1} / {photos.length}</span>
        <button className="party-icon" type="button" onClick={() => advance(1)} aria-label="Next photo"><ArrowRight size={18}/></button>
      </div>}
    </div>
    {photos.length > 1 && <div className="gallery-thumbs">{photos.map((url, i) =>
      <button type="button" key={url + i} className="mini-photo" onClick={() => setIndex(i)} aria-label={`Show memory ${i + 1}`} aria-pressed={i === index}>
        <ArtImage src={url} alt=""/>
      </button>)}</div>}
    <dialog className="photo-dialog" ref={dialog} aria-label="Full-screen photo" onClick={event => { if (event.target === dialog.current) dialog.current.close() }}
      onKeyDown={event => { if (event.key === 'ArrowLeft') advance(-1); if (event.key === 'ArrowRight') advance(1) }}>
      <div className="photo-dialog-inner">
        <button className="party-icon photo-close" type="button" onClick={() => dialog.current?.close()} aria-label="Close photo"><X size={20}/></button>
        {photos.length > 1 && <button className="party-icon" type="button" onClick={() => advance(-1)} aria-label="Previous full-screen photo"><ArrowLeft size={18}/></button>}
        <ArtImage src={current} alt={`Birthday memory ${index + 1} of ${photos.length}`}/>
        {photos.length > 1 && <button className="party-icon" type="button" onClick={() => advance(1)} aria-label="Next full-screen photo"><ArrowRight size={18}/></button>}
      </div>
    </dialog>
  </section>
}

function Cake({ celebrate }: { celebrate: () => void }) {
  const [blown, setBlown] = useState(false)
  return <section className="party-section party-cake" aria-labelledby="cake-title">
    <p className="party-kicker">A LITTLE BIRTHDAY RITUAL</p><h2 id="cake-title">Make a wish.</h2>
    <div className={`cake-art ${blown ? 'candles-out' : ''}`} aria-hidden="true">
      <div className="candles">{[0, 1, 2, 3, 4].map(i => <span key={i} style={{ '--i': i } as CSSProperties}><i/></span>)}</div>
      <div className="cake-tier cake-upper"/><div className="cake-tier cake-lower"/><div className="cake-plate"/>
    </div>
    <button type="button" className="party-button" onClick={() => { setBlown(!blown); if (!blown) celebrate() }}>
      <CakeSlice size={17}/>{blown ? 'Relight the candles' : 'Blow out the candles'}
    </button>
    {blown && <p className="cake-note" role="status">Wish made!</p>}
  </section>
}

function Letter({ message, sender, speed }: { message: string; sender: string; speed: number }) {
  const reduced = useReducedMotion()
  const [open, setOpen] = useState(false)
  const [text, setText] = useState('')
  useEffect(() => {
    if (!open || reduced) return
    const segments = letterSegmenter ? Array.from(letterSegmenter.segment(message), part => part.segment) : Array.from(message)
    const batch = Math.max(1, Math.ceil(segments.length / 130))
    let shown = 0
    const timer = window.setInterval(() => {
      shown += batch
      setText(segments.slice(0, shown).join(''))
      if (shown >= segments.length) window.clearInterval(timer)
    }, 24 / speed)
    return () => window.clearInterval(timer)
  }, [open, reduced, message, speed])
  return <section className="party-section party-letter" aria-labelledby="letter-title">
    <p className="party-kicker">SEALED WITH LOVE</p><h2 id="letter-title">A letter for you.</h2>
    <button type="button" className={`envelope ${open ? 'envelope-open' : ''}`} aria-label={open ? 'Close the letter' : 'Open the letter'}
      aria-expanded={open} onClick={() => { setText(''); setOpen(!open) }}><span/><Heart size={26} fill="currentColor"/></button>
    <AnimatePresence initial={false}>{open && <motion.div className="letter-paper" initial={reduced ? false : { opacity: 0, y: 15 }} animate={{ opacity: 1, y: 0 }}
      exit={reduced ? undefined : { opacity: 0 }} transition={{ duration: reduced ? 0 : 0.36 / speed }}>
      <p className="sr-only">{message}</p><p aria-hidden="true">{reduced ? message : text}</p><b>— {sender}</b>
    </motion.div>}</AnimatePresence>
  </section>
}

function downloadBirthdayCard(data: BirthdayView) {
  const canvas = document.createElement('canvas')
  canvas.width = 1080
  canvas.height = 1080
  const ctx = canvas.getContext('2d')
  if (!ctx) return
  const night = data.theme.appearance === 'dark'
  ctx.fillStyle = night ? '#171024' : '#faf1fa'
  ctx.fillRect(0, 0, 1080, 1080)
  ctx.strokeStyle = toHex(data.theme.accent)
  ctx.lineWidth = 4
  ctx.strokeRect(55, 55, 970, 970)
  ctx.textAlign = 'center'
  ctx.fillStyle = night ? '#f6ecff' : '#21142c'
  ctx.font = '48px Georgia'
  ctx.fillText('Happy birthday', 540, 420)
  ctx.font = '105px Georgia'
  ctx.fillText(data.name, 540, 570, 870)
  ctx.font = '34px Georgia'
  ctx.fillText(`With love, ${data.sender}`, 540, 710, 850)
  canvas.toBlob(blob => {
    if (!blob) return
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = 'wishwithme-birthday-card.png'
    a.click()
    window.setTimeout(() => URL.revokeObjectURL(url), 1000)
  }, 'image/png')
}

export default function Recipient({ data, embedded = false }: { data: BirthdayView; embedded?: boolean }) {
  const [phase, setPhase] = useState<Phase>('closed')
  const [run, setRun] = useState(0)
  const [playing, setPlaying] = useState(false)
  const [expired, setExpired] = useState(false)
  const audio = useRef<HTMLAudioElement>(null)
  const container = useRef<HTMLDivElement>(null)
  const timeout = useRef<number>(undefined)
  const reduced = useReducedMotion()
  const t = getTemplate(data.template)
  const greetingName = data.nickname || data.name || 'Birthday star'
  const cover = data.assets.cover
  const photo = data.assets['gift-photo'] || cover
  const memoryPhotos = Array.from(new Set([cover, ...data.photos].filter(Boolean)))
  useEffect(() => {
    if (!data.expiresAt || embedded) return
    const expires = Date.parse(data.expiresAt)
    function check() {
      if (Date.now() >= expires) {
        audio.current?.pause()
        setExpired(true)
      }
    }
    const timer = window.setTimeout(check, Math.max(0, expires - Date.now()))
    window.addEventListener('pageshow', check)
    document.addEventListener('visibilitychange', check)
    return () => {
      window.clearTimeout(timer)
      window.removeEventListener('pageshow', check)
      document.removeEventListener('visibilitychange', check)
    }
  }, [data.expiresAt, embedded])
  useEffect(() => () => window.clearTimeout(timeout.current), [])
  function celebrate(cake = false) {
    if (reduced || embedded || expired) return
    void import('canvas-confetti').then(({ default: confetti }) => {
      const colors = [data.theme.confetti, data.theme.accent, data.theme.secondary].filter(color => color.a > 0).map(toHex)
      if (!colors.length) return
      const common = { colors, disableForReducedMotion: true, ticks: 170 }
      confetti({ ...common, particleCount: cake ? 60 : 88, spread: 79, origin: { y: 0.57 } })
      if (!cake) {
        confetti({ ...common, particleCount: 28, spread: 42, angle: 62, origin: { x: 0.11, y: 0.73 } })
        confetti({ ...common, particleCount: 28, spread: 42, angle: 118, origin: { x: 0.89, y: 0.73 } })
      }
    }).catch(() => undefined)
  }
  function open() {
    if (phase !== 'closed' || expired) return
    setPhase('opening')
    const player = audio.current
    if (player && !embedded) {
      player.muted = true
      void player.play().then(() => setPlaying(true)).catch(() => setPlaying(false))
    }
    timeout.current = window.setTimeout(() => {
      setPhase('open')
      if (player) player.muted = false
      celebrate()
    }, reduced ? 25 : 1900 / data.theme.speed)
  }
  function replay() {
    window.clearTimeout(timeout.current)
    if (audio.current) { audio.current.pause(); audio.current.currentTime = 0 }
    setPlaying(false)
    setPhase('closed')
    setRun(value => value + 1)
    container.current?.scrollIntoView({ behavior: reduced || embedded ? 'instant' : 'smooth' })
    requestAnimationFrame(() => container.current?.querySelector<HTMLButtonElement>('.gift-trigger')?.focus({ preventScroll: true }))
  }
  function toggleSound() {
    const player = audio.current
    if (!player) return
    if (!player.paused) { player.pause(); setPlaying(false) }
    else { player.muted = false; void player.play().then(() => setPlaying(true)).catch(() => setPlaying(false)) }
  }
  if (expired) return <main className="status-page"><div><Sparkles size={45}/><h1>A birthday remembered.</h1><p>{expiredMessage}</p><Link href="/" className="button button-outline">Back to WishWithMe</Link></div></main>
  return <div ref={container} className={`recipient layout-${t.id} ${embedded ? 'embedded' : ''}`} style={themeStyle(data.theme)}>
    <div className="party-atmosphere" aria-hidden="true">
      {data.assets.background && <ArtImage src={data.assets.background} alt="" className="party-background" eager/>}
      <div className={`party-effect effect-${t.effect}`}/><Particles density={Math.round(data.theme.density)} effect={t.effect}/>
    </div>
    {data.assets.music && !embedded && <audio ref={audio} src={data.assets.music} loop preload="none" onPause={() => setPlaying(false)} onError={() => setPlaying(false)}/>}
    {!embedded && <div className="party-nav"><Brand/>{data.assets.music && phase === 'open' && <button type="button" className="party-icon" onClick={toggleSound} aria-label={playing ? 'Pause music' : 'Play music'}>{playing ? <Volume2 size={19}/> : <VolumeX size={19}/>}</button>}</div>}
    <section className="party-welcome" aria-labelledby="party-name">
      <div className="party-intro">
        <p className="party-kicker"><Sparkles size={15}/> {phase === 'open' ? 'A DAY TO CELEBRATE YOU' : 'SOMEONE HAS A SURPRISE FOR YOU'}</p>
        <h1 id="party-name">{greetingName}<span>.</span></h1>
        {data.nickname && data.name !== greetingName && <p className="party-full-name">For {data.name}</p>}
        <p>{phase === 'open' ? 'Your celebration has only just begun.' : 'A little birthday magic awaits.'}</p>
        {phase === 'open' && <a className="party-button party-anchor" href={embedded ? undefined : '#celebration'} onClick={embedded ? () => container.current?.querySelector('.party-celebration')?.scrollIntoView({ block: 'nearest' }) : undefined} role={embedded ? 'button' : undefined} tabIndex={embedded ? 0 : undefined}
          onKeyDown={embedded ? event => { if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); event.currentTarget.click() } } : undefined}>See your surprise <ArrowDown size={16}/></a>}
      </div>
      <GiftBox phase={phase} name={greetingName} wrap={data.wrapping} onOpen={open} photo={photo}/>
      <div className="party-welcome-note" aria-hidden="true"><span>✦</span> {t.label} <span>✦</span></div>
    </section>
    {phase === 'open' && <motion.div key={run} className="party-revealed" initial={reduced ? false : { opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: reduced ? 0 : .65 / data.theme.speed }}>
      <section className="party-section party-celebration" id={embedded ? undefined : 'celebration'} aria-labelledby="celebration-title">
        <div className="balloon-field" aria-hidden="true">{Array.from({ length: embedded ? 4 : 9 }, (_, i) => <span key={i} style={{ '--i': i } as CSSProperties}/>)}</div>
        <div className="firework-sparks" aria-hidden="true"><i/><i/><i/></div>
        {photo && <div className="celebration-portrait"><ArtImage src={photo} alt={data.name || 'Birthday portrait'}/></div>}
        <p className="party-kicker">{data.age !== null ? `CELEBRATING ${data.age} YEARS` : 'TODAY IS ALL YOURS'}</p>
        <h2 id="celebration-title">Happy Birthday,<br/><span>{data.name || greetingName}!</span></h2>
        {data.quote && <blockquote>{data.quote}</blockquote>}
        {data.birthday && <p className="party-date"><time dateTime={data.birthday}>{new Intl.DateTimeFormat('en', { dateStyle: 'long', timeZone: 'UTC' }).format(new Date(data.birthday))}</time></p>}
        <p className="party-wish">{data.message.trim().split(/\n/)[0] || 'Here’s to another wonderful year.'}</p>
      </section>
      {memoryPhotos.length > 0 && <Gallery photos={memoryPhotos}/>}
      <Cake celebrate={() => celebrate(true)}/>
      <Letter message={data.message || 'So glad we get to celebrate you.'} sender={data.sender || 'Someone who cares'} speed={data.theme.speed}/>
      <section className="party-section party-final">
        <Heart size={34} strokeWidth={1.4}/><h2>One last thing.</h2>
        <p>{data.finalMessage || 'Thank you for being exactly who you are. Happy birthday!'}</p>
        <p className="party-signature">With love, {data.sender || 'Someone who cares'}{data.relationship && <small>{data.relationship}</small>}</p>
        <div className="party-final-actions"><button className="party-button" type="button" onClick={replay}><RotateCcw size={17}/> Replay celebration</button>
          {data.downloadCard && <button className="party-button" type="button" onClick={() => downloadBirthdayCard(data)}><Download size={17}/> Download card</button>}</div>
      </section>
    </motion.div>}
  </div>
}
