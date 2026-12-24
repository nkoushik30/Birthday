'use client'

import { useState } from 'react'
import { Download, RotateCcw, Save, Shuffle, Upload } from 'lucide-react'
import { colorKeys, colors, controlKeys, controls, defaultTheme, parseHex, templates, themeSchema, toCSS, toHex, type ColorKey, type RGBA, type Theme } from '@/lib/model'

const preferenceKey = 'wishwithme.theme-preference.v1'

function ColorFields({ value, name, update, reset }: { value: RGBA; name: string; update: (color: RGBA) => void; reset: () => void }) {
  const [hexEdit, setHexEdit] = useState<string | null>(null)
  const [rgbEdit, setRgbEdit] = useState<string | null>(null)
  const rgb = `${value.r}, ${value.g}, ${value.b}`
  function commitHex(candidate: string) {
    const result = parseHex(candidate, value.a)
    if (result) update(result)
  }
  function commitRgb(candidate: string) {
    const parts = candidate.trim().split(/\s*,\s*|\s+/)
    if (parts.length !== 3 || parts.some(item => !/^\d{1,3}$/.test(item) || Number(item) > 255)) return
    const [r, g, b] = parts.map(Number)
    update({ r, g, b, a: value.a })
  }
  return <div className="color-fields">
    <div className="color-inputs">
      <label>Visual picker<input aria-label={`${name} visual color picker`} type="color" value={toHex(value)} onChange={e => commitHex(e.target.value)}/></label>
      <label>HEX<input aria-label={`${name} HEX`} value={hexEdit ?? toHex(value)} maxLength={7} spellCheck={false}
        onChange={e => { setHexEdit(e.target.value); commitHex(e.target.value) }} onBlur={() => setHexEdit(null)}/></label>
      <label>RGB<input aria-label={`${name} RGB`} value={rgbEdit ?? rgb} maxLength={15} spellCheck={false}
        onChange={e => { setRgbEdit(e.target.value); commitRgb(e.target.value) }} onBlur={() => setRgbEdit(null)}/></label>
    </div>
    {(['r', 'g', 'b', 'a'] as const).map((channel, i) => {
      const label = ['Red', 'Green', 'Blue', 'Opacity'][i]
      return <label className="range-field" key={channel}><span>{label}</span><input type="range" aria-label={`${name} ${label}`}
        min={0} max={channel === 'a' ? 1 : 255} step={channel === 'a' ? .01 : 1} value={value[channel]}
        onChange={e => update({ ...value, [channel]: Number(e.target.value) })}/>
        <output>{channel === 'a' ? Math.round(value.a * 100) + '%' : value[channel]}</output></label>
    })}
    <button className="text-button" type="button" onClick={() => { setHexEdit(null); setRgbEdit(null); reset() }}><RotateCcw size={14}/> Reset {name.toLowerCase()}</button>
  </div>
}
export default function ThemeEditor({ theme, template, setTheme }: { theme: Theme; template: string; setTheme: (theme: Theme) => void }) {
  const [active, setActive] = useState<ColorKey>('primary')
  const [status, setStatus] = useState('')
  const baseline = defaultTheme(template)
  function load(raw: string) {
    try {
      const result = themeSchema.safeParse(JSON.parse(raw))
      if (!result.success) throw new Error('Invalid theme')
      setTheme(result.data)
      setStatus('Theme loaded.')
    } catch { setStatus('This JSON does not match the WishWithMe theme format.') }
  }
  function save() {
    try { localStorage.setItem(preferenceKey, JSON.stringify(theme)); setStatus('Theme saved to this browser’s preferences.') }
    catch { setStatus('Browser preferences are unavailable.') }
  }
  function exportTheme() {
    const url = URL.createObjectURL(new Blob([JSON.stringify(theme, null, 2)], { type: 'application/json' }))
    const link = document.createElement('a')
    link.download = 'wishwithme-theme.json'
    link.href = url
    link.click()
    window.setTimeout(() => URL.revokeObjectURL(url), 1000)
    setStatus('Theme exported.')
  }
  function randomize() {
    // Reuse coordinated template palettes so randomized themes start from readable combinations.
    const selected = templates[Math.floor(Math.random() * templates.length)]
    const random = defaultTheme(selected.id)
    setTheme({ ...theme, ...Object.fromEntries(colorKeys.map(key => [key, random[key]])), appearance: random.appearance, gradientAngle: Math.round(Math.random() * 360), density: Math.round(Math.random() * 34 + 8) })
    setStatus('New palette applied.')
  }
  return <section className="editor-panel"><h2>Theme studio</h2><p>Fine-tune the palette and atmosphere. Changes appear in the preview as you make them.</p>
    <div className="color-list" aria-label="Theme colors">
      {colorKeys.map(key => <button type="button" key={key} className="color-chip" aria-pressed={active === key} onClick={() => setActive(key)}>
        <span style={{ background: toCSS(theme[key]) }}/>{colors[key]}
      </button>)}
    </div>
    <fieldset className="color-detail"><legend>{colors[active]}</legend>
      <ColorFields key={active} value={theme[active]} name={colors[active]} update={value => setTheme({ ...theme, [active]: value })}
        reset={() => setTheme({ ...theme, [active]: baseline[active] })}/>
    </fieldset>
    <h3>Atmosphere & typography</h3>
    {controlKeys.map(key => {
      const { label, min, max, step, unit } = controls[key]
      return <label className="range-field" key={key}><span>{label}</span><input type="range" aria-label={label} min={min} max={max} step={step} value={theme[key]}
        onChange={e => setTheme({ ...theme, [key]: Number(e.target.value) })}/>
        <output>{key === 'glassOpacity' ? Math.round(theme[key] * 100) + '%' : `${theme[key]}${unit}`}</output></label>
    })}
    <div className="field-grid">
      <label>Font<select value={theme.font} onChange={e => setTheme({ ...theme, font: e.target.value as Theme['font'] })}>
        <option value="serif">Editorial serif</option><option value="sans">Modern sans</option><option value="mono">Monospace</option>
        <option value="rounded">Rounded sans</option><option value="classic">Classic serif</option></select></label>
      <label>Appearance<select value={theme.appearance} onChange={e => {
        const appearance = e.target.value as Theme['appearance']
        if (appearance === theme.appearance) return
        const tonal = defaultTheme(appearance === 'light' ? 'minimal-white-glass' : 'purple-aurora')
        const base = Object.fromEntries((['background', 'gradientStart', 'gradientEnd', 'heading', 'body', 'glass', 'shadow'] as const).map(key => [key, tonal[key]]))
        setTheme({ ...theme, ...base, appearance })
      }}><option value="dark">Dark</option><option value="light">Light</option></select></label>
    </div>
    <div className="tool-row">
      <button className="button button-outline" type="button" onClick={save}><Save size={15}/> Save theme</button>
      <button className="button button-outline" type="button" onClick={() => {
        try { const saved = localStorage.getItem(preferenceKey); if (saved) load(saved); else setStatus('No saved theme in this browser.') }
        catch { setStatus('Browser preferences are unavailable.') }
      }}>Load saved</button>
      <button className="button button-outline" type="button" onClick={() => { setTheme(baseline); setStatus('Template palette restored.') }}><RotateCcw size={15}/> Reset</button>
      <button className="button button-outline" type="button" onClick={randomize}><Shuffle size={15}/> Randomize</button>
      <label className="button button-outline file-button"><Upload size={15}/> Import JSON<input type="file" accept=".json,application/json"
        onChange={e => { const file = e.target.files?.[0]; e.target.value = ''; if (file) {
          if (file.size > 40_000) setStatus('Theme file is too large.')
          else void file.text().then(load).catch(() => setStatus('Theme could not be read.'))
        } }}/></label>
      <button className="button button-outline" type="button" onClick={exportTheme}><Download size={15}/> Export JSON</button>
    </div>
    <p className="form-status" aria-live="polite">{status}</p>
  </section>
}
