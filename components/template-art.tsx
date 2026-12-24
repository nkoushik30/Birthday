import { Camera, Cloud, Crown, Diamond, Flower2, Gem, Heart, MoonStar, Sparkles, Waves, Zap } from 'lucide-react'
import { getTemplate } from '@/lib/model'
import type { CSSProperties } from 'react'

const icons = { camera: Camera, cloud: Cloud, crown: Crown, diamond: Diamond, flower: Flower2, gem: Gem, heart: Heart, moon: MoonStar, sparkles: Sparkles, waves: Waves, zap: Zap }
export function TemplateArt({ id }: { id: string }) {
  const t = getTemplate(id)
  const Icon = icons[t.glyph as keyof typeof icons]
  const [primary, , accent, bg, start] = t.palette
  const style = { '--art-primary': primary, '--art-accent': accent, '--art-bg': bg, '--art-start': start } as CSSProperties
  return <div className={`template-art art-${t.effect}`} style={style} aria-hidden="true">
    <span className="art-ring"/><span className="art-dot art-dot-one"/><span className="art-dot art-dot-two"/>
    <span className="art-dot art-dot-three"/><Icon className="art-glyph" size={39} strokeWidth={1.14}/>
  </div>
}
