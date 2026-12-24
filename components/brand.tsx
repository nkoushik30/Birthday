import Link from 'next/link'
import { ArrowUpRight, Gift, Sparkles } from 'lucide-react'

export function Brand() {
  return <Link className="brand" href="/" aria-label="WishWithMe home"><span className="brand-icon"><Gift size={19} strokeWidth={1.65}/></span><span>Wish<span className="brand-soft">With</span>Me<span className="brand-dot">.</span></span></Link>
}

export function SiteNav({ studio = false }: { studio?: boolean }) {
  return <header className="site-header"><div className="site-nav"><Brand/>
    <nav aria-label="Main navigation">
      {studio ? <><Link href="/create">Creator</Link><Link href="/manage">Manage</Link></> : <><Link href="/#templates">Templates</Link><Link href="/#how-it-works">How it works</Link></>}
    </nav>
    <Link className="button button-outline nav-cta" href={studio ? '/' : '/create'}>{studio ? 'Back home' : 'Create a surprise'}<ArrowUpRight size={15}/></Link>
  </div></header>
}

export function Footer() {
  return <footer className="site-footer shell"><Brand/><p>Make their day feel extraordinary.</p><Link href="/#templates">Explore templates <Sparkles size={14}/></Link></footer>
}
