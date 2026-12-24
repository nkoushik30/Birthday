import Image from 'next/image'
import Link from 'next/link'
import { ArrowDown, ArrowRight, ArrowUpRight, Clock3, Gift, Heart, Link2, Play, Sparkles, WandSparkles } from 'lucide-react'
import { Footer, SiteNav } from '@/components/brand'
import { TemplateArt } from '@/components/template-art'
import { templates } from '@/lib/model'

const featured = ['royal-black-gold', 'rose-gold-luxury', 'purple-aurora', 'cosmic-midnight']
const ordered = [...featured.map(id => templates.find(t => t.id === id)!), ...templates.filter(t => !featured.includes(t.id))]
const steps = [
  { icon: WandSparkles, title: 'Make it theirs', text: 'Pick a theme, upload your favorite photos, and write the words only you could say.' },
  { icon: Gift, title: 'Wrap the surprise', text: 'Choose wrapping and colors, then try the full gift-opening experience in preview.' },
  { icon: Link2, title: 'Send the magic', text: 'Share one link. They can open it on their phone or computer for 48 hours.' },
]
export default function Home() {
  return <>
    <SiteNav/>
    <main>
      <section className="hero shell" aria-labelledby="hero-title">
        <div className="hero-copy">
          <p className="eyebrow hero-label"><Sparkles size={14}/> THE BIRTHDAY SURPRISE STUDIO</p>
          <h1 id="hero-title">Make their<br/>birthday <em>magic.</em></h1>
          <p className="hero-description">Turn favorite memories into an unforgettable birthday surprise. Personal touches, a gift to unwrap, and a little magic in one link.</p>
          <div className="hero-actions">
            <Link href="/create" className="button button-primary"><Gift size={18}/> Create a surprise <ArrowRight size={17}/></Link>
            <Link href="/preview" className="button button-outline"><Play size={15}/> View a demo</Link>
          </div>
          <div className="hero-meta"><span><Clock3 size={15}/> 48-hour private link</span><i/><span><Heart size={15}/> Made personal</span></div>
        </div>
        <div className="hero-visual">
          <div className="hero-image-frame"><Image src="/hero.webp" alt="A violet gift box wrapped in a luminous satin bow" fill priority sizes="(max-width: 760px) 100vw, 58vw" className="hero-image"/></div>
          <div className="hero-star hs1">✧</div><div className="hero-star hs2">✦</div><div className="hero-star hs3">✧</div>
          <div className="hero-caption"><span/><p>THE UNWRAPPING MOMENT</p><span/></div>
        </div>
        <Link className="skip-templates" href="#templates" aria-label="Scroll to templates"><ArrowDown size={16}/></Link>
      </section>
      <section id="templates" className="templates-section shell" aria-labelledby="templates-title">
        <div className="section-head"><div><p className="eyebrow"><Sparkles size={13}/> THE TEMPLATE COLLECTION</p><h2 id="templates-title">A different kind of <em>celebration.</em></h2></div><p>Twelve distinct worlds. One surprise only you can make.</p></div>
        <div className="template-grid">{ordered.map(t => <Link className="template-card" key={t.id} href={`/preview?template=${t.id}`} aria-label={`Preview ${t.name}`}>
          <TemplateArt id={t.id}/><div className="template-card-foot"><div><h3>{t.label}</h3><span>{t.style}</span></div><ArrowUpRight size={17}/></div>
        </Link>)}</div>
      </section>
      <section className="how-section shell" id="how-it-works">
        <p className="eyebrow"><Sparkles size={13}/> HOW IT WORKS</p><h2>From a thought to <em>a surprise.</em></h2>
        <div className="step-grid">{steps.map(({ icon: Icon, title, text }) => <article key={title}><Icon size={24}/><h3>{title}</h3><p>{text}</p></article>)}</div>
        <Link href="/create" className="button button-primary">Create a surprise <ArrowRight size={17}/></Link>
      </section>
    </main>
    <Footer/>
  </>
}
