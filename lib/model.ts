import { z } from 'zod'
import catalog from '../data/templates.json'
import type { CSSProperties } from 'react'

export const colors = {
  primary: 'Primary', secondary: 'Secondary', accent: 'Accent', background: 'Background',
  gradientStart: 'Gradient start', gradientEnd: 'Gradient end', heading: 'Heading',
  body: 'Body text', glass: 'Glass card', border: 'Border', button: 'Button',
  buttonHover: 'Button hover', giftBox: 'Gift box', ribbon: 'Gift ribbon', balloon: 'Balloon',
  confetti: 'Confetti', glow: 'Glow', shadow: 'Shadow', particle: 'Particle',
} as const

export type ColorKey = keyof typeof colors
export const colorKeys = Object.keys(colors) as ColorKey[]
const channel = z.number().int().min(0).max(255)
export const rgba = z.strictObject({ r: channel, g: channel, b: channel, a: z.number().min(0).max(1) })
export type RGBA = z.infer<typeof rgba>
export const controls = {
  glassBlur: { label: 'Glass blur', min: 0, max: 40, step: 1, unit: 'px' },
  glassOpacity: { label: 'Glass transparency', min: 0, max: 1, step: 0.01, unit: '' },
  borderRadius: { label: 'Border radius', min: 0, max: 48, step: 1, unit: 'px' },
  speed: { label: 'Animation speed', min: 0.5, max: 2, step: 0.05, unit: '×' },
  glowIntensity: { label: 'Glow intensity', min: 0, max: 2, step: 0.05, unit: '×' },
  density: { label: 'Particle density', min: 0, max: 70, step: 1, unit: '' },
  fontSize: { label: 'Font scale', min: 0.8, max: 1.3, step: 0.05, unit: '×' },
  gradientAngle: { label: 'Gradient angle', min: 0, max: 360, step: 1, unit: '°' },
} as const
export const controlKeys = Object.keys(controls) as (keyof typeof controls)[]
const colorShape = Object.fromEntries(colorKeys.map(key => [key, rgba])) as Record<ColorKey, typeof rgba>
const controlShape = Object.fromEntries(controlKeys.map(key => [key, z.number().min(controls[key].min).max(controls[key].max)])) as Record<keyof typeof controls, z.ZodNumber>
export const themeSchema = z.strictObject({
  ...colorShape, ...controlShape,
  font: z.enum(['serif', 'sans', 'mono', 'rounded', 'classic']),
  appearance: z.enum(['light', 'dark']),
})
export type Theme = z.infer<typeof themeSchema>
export const templates = catalog as {
  id: string; name: string; label: string; style: string; effect: string; font: Theme['font'];
  wrap: 'foil' | 'satin' | 'glass' | 'paper'; palette: string[]; glyph: string; light?: boolean;
}[]
export const getTemplate = (id: string) => templates.find(item => item.id === id) ?? templates[7]
export const parseHex = (value: string, a = 1): RGBA | null => {
  const hex = value.trim().replace(/^#/, '')
  if (!/^[a-f\d]{6}$/i.test(hex)) return null
  const n = Number.parseInt(hex, 16)
  return { r: n >> 16, g: (n >> 8) & 255, b: n & 255, a }
}
export const toHex = ({ r, g, b }: RGBA) => '#' + [r, g, b].map(n => n.toString(16).padStart(2, '0')).join('')
export const toCSS = ({ r, g, b, a }: RGBA) => `rgb(${r} ${g} ${b} / ${a})`

export function defaultTheme(id: string): Theme {
  const t = getTemplate(id)
  const [primary, secondary, accent, background, gradientStart, gradientEnd, heading, body] = t.palette
  const c = (hex: string, a = 1) => parseHex(hex, a)!
  return {
    primary: c(primary), secondary: c(secondary), accent: c(accent), background: c(background),
    gradientStart: c(gradientStart), gradientEnd: c(gradientEnd), heading: c(heading), body: c(body),
    glass: c(t.light ? '#ffffff' : '#b7a5e1', 0.8), border: c(accent, 0.4), button: c(primary),
    buttonHover: c(accent), giftBox: c(primary), ribbon: c(t.light ? secondary : accent),
    balloon: c(primary), confetti: c(accent), glow: c(primary, 0.6),
    shadow: c(t.light ? '#54415c' : '#03020a', 0.55), particle: c(accent, 0.7),
    glassBlur: t.id === 'minimal-white-glass' ? 26 : 15, glassOpacity: 0.19, borderRadius: 24,
    speed: 1, glowIntensity: 1, density: t.id === 'minimal-white-glass' ? 5 : 25, fontSize: 1,
    gradientAngle: 145, font: t.font, appearance: t.light ? 'light' : 'dark',
  }
}

const fontStacks: Record<Theme['font'], string> = {
  serif: 'var(--font-display), Georgia, serif', sans: 'var(--font-body), Arial, sans-serif',
  mono: 'ui-monospace, monospace', rounded: 'ui-rounded, Trebuchet MS, sans-serif',
  classic: 'Palatino Linotype, Palatino, Georgia, serif',
}
export function themeStyle(theme: Theme): CSSProperties {
  return {
    ...Object.fromEntries(colorKeys.map(key => [`--t-${key}`, toCSS(theme[key])])),
    ...Object.fromEntries(controlKeys.map(key => [`--t-${key}`, `${theme[key]}${controls[key].unit === '×' ? '' : controls[key].unit}`])),
    '--t-font': fontStacks[theme.font], '--t-appearance': theme.appearance,
  } as CSSProperties
}

const clean = (max: number) => z.string().max(max + 30).transform(s => s.normalize('NFC').replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '').trim()).pipe(z.string().max(max))
export const textSchema = {
  name: clean(70).pipe(z.string().min(1, 'Enter the recipient name.')),
  nickname: clean(50), birthday: z.union([z.iso.date(), z.literal('')]),
  age: z.number().int().min(0).max(130).nullable(),
  sender: clean(70).pipe(z.string().min(1, 'Enter the sender name.')),
  relationship: clean(60), message: clean(3500).pipe(z.string().min(1, 'Write a birthday message.')),
  quote: clean(250), finalMessage: clean(800),
}
export const baseSchema = z.strictObject({
  ...textSchema,
  template: z.string().refine(id => templates.some(t => t.id === id), 'Unknown template.'),
  theme: themeSchema,
  wrapping: z.enum(['foil', 'satin', 'glass', 'paper']),
  downloadCard: z.boolean(),
})
export type BirthdayFields = z.infer<typeof baseSchema>
export const imageRoles = ['cover', 'gift-photo', 'background', ...Array.from({ length: 10 }, (_, i) => `photo-${String(i + 1).padStart(2, '0')}`)] as const
export const roles = [...imageRoles, 'music']
export const roleSchema = z.string().refine(role => roles.includes(role), 'Invalid media role.')
export const assetFilename = (role: string) => role === 'music' ? 'music.mp3' : `${role}.webp`
export const shortId = /^[A-Za-z0-9_-]{24}$/
export const birthdayId = /^[A-Za-z0-9_-]{24}\.[0-9a-z]{8,11}\.[A-Za-z0-9_-]{22}$/
export const assetRefSchema = z.strictObject({
  role: roleSchema, ref: z.string().regex(/^(existing|[A-Za-z0-9_-]{24})$/),
})
export const mediaRefsSchema = z.array(assetRefSchema).max(11).superRefine((assets, ctx) => {
  if (new Set(assets.map(asset => asset.role)).size !== assets.length) {
    ctx.addIssue({ code: 'custom', message: 'Each media role may only be used once.' })
  }
  if (assets.filter(asset => asset.role !== 'music').length > 10) {
    ctx.addIssue({ code: 'custom', message: 'Upload up to 10 photos total.' })
  }
})
export const publishSchema = baseSchema.extend({
  assets: mediaRefsSchema,
  edit: z.object({ id: z.string().regex(birthdayId), version: z.string().max(150) }).optional(),
  duplicate: z.string().regex(birthdayId).optional(),
}).refine(data => !(data.edit && data.duplicate), 'Choose edit or duplicate.')
export type SavedBirthday = BirthdayFields & {
  id: string; schemaVersion: 1; createdAt: string; expiresAt: string;
  assets: Record<string, string>; revision: string;
}
export type BirthdayView = Omit<SavedBirthday, 'revision'> & { photos: string[] }
export function toView(config: SavedBirthday): BirthdayView {
  const { revision, ...view } = config
  const assets = Object.fromEntries(Object.keys(view.assets).map(role => [
    role, `/api/birthday/${view.id}/media/${role}?v=${revision}`,
  ]))
  return { ...view, assets, photos: Object.keys(assets).filter(role => role.startsWith('photo-')).sort().map(role => assets[role]) }
}
export function newFields(id = 'purple-aurora'): BirthdayFields {
  const template = getTemplate(id)
  return {
    name: '', nickname: '', birthday: '', age: null, sender: '', relationship: '', message: '',
    quote: '', finalMessage: '', template: template.id, theme: defaultTheme(template.id), wrapping: template.wrap, downloadCard: true,
  }
}
export const sample: BirthdayView = {
  ...newFields(), name: 'Amelia', nickname: 'Sunshine', age: 25, sender: 'Your favorite people',
  message: 'Here’s to another year of sky-high dreams, spontaneous adventures and laughing until it hurts. Happy birthday, Amelia!',
  quote: 'The best is still being written.', finalMessage: 'May the whole year feel a little like this.',
  id: '', schemaVersion: 1, createdAt: '', expiresAt: '',
  assets: { cover: '/demo-portrait.webp' }, photos: ['/hero.webp'],
}
