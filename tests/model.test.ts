import { test } from 'node:test'
import assert from 'node:assert/strict'
import sharp from 'sharp'
import { AppError, createSession, isExpired, LIFETIME, newBirthdayId, randomId, requireOrigin, signedExpiry, validSession } from '../lib/access'
import { birthdayId, defaultTheme, newFields, parseHex, publishSchema, templates, themeSchema, themeStyle, toHex } from '../lib/model'
import { sanitizePhoto, validateMusic } from '../lib/uploads'

process.env.SESSION_SECRET = 'testing-only-this-is-not-a-production-secret'
const now = 1_790_000_000_000
const valid = { ...newFields(), name: 'Sam', sender: 'Jo', message: 'Have a lovely birthday!', assets: [] }

test('server timestamps and authenticated IDs enforce the exact 48-hour boundary', () => {
  const ids = new Set(Array.from({ length: 150 }, () => newBirthdayId(randomId(), now)))
  assert.equal(ids.size, 150)
  for (const id of ids) {
    assert.match(id, birthdayId)
    assert.equal(signedExpiry(id), now + 48 * 60 * 60 * 1000)
    const forged = id.replace(/\.[^.]+\./, '.12345678.')
    assert.equal(signedExpiry(forged), null)
  }
  const expiry = new Date(now + LIFETIME).toISOString()
  assert.equal(isExpired(expiry, now + LIFETIME - 1), false)
  assert.equal(isExpired(expiry, now + LIFETIME), true)
})

test('session signatures and origin checks enforce creator access', () => {
  const session = createSession(now)
  assert.equal(validSession(session, now), true)
  assert.equal(validSession(session.slice(0, -1) + (session.endsWith('A') ? 'B' : 'A'), now), false)
  assert.equal(validSession(session, now + 8 * 60 * 60 * 1000), false)
  assert.throws(() => requireOrigin(new Request('http://localhost:3000/api/publish', { headers: { Origin: 'https://elsewhere.example' } })), AppError)
  assert.doesNotThrow(() => requireOrigin(new Request('http://localhost:3000/api/publish', { headers: { Origin: 'http://localhost:3000' } })))
})

test('catalog has 12 valid templates and independent theme snapshots', () => {
  assert.equal(new Set(templates.map(t => t.id)).size, 12)
  for (const item of templates) assert.equal(themeSchema.safeParse(defaultTheme(item.id)).success, true)
  const first = defaultTheme('purple-aurora')
  const second = defaultTheme('purple-aurora')
  first.primary = parseHex('#1532FE', .88)!
  assert.equal(toHex(first.primary), '#1532fe')
  assert.notDeepEqual(first.primary, second.primary)
  assert.match(String(themeStyle(first)['--t-primary' as keyof ReturnType<typeof themeStyle>]), /21 50 254 \/ 0.88/)
  assert.equal(newFields('missing-template').template, 'purple-aurora')
})

test('publishing rejects invalid sliders, duplicate roles, oversized photo counts and invalid text', () => {
  assert.equal(publishSchema.safeParse(valid).success, true)
  assert.equal(publishSchema.safeParse({ ...valid, name: '\n\u0000 ' }).success, false)
  assert.equal(publishSchema.safeParse({ ...valid, birthday: '2025-02-30' }).success, false)
  assert.equal(publishSchema.safeParse({ ...valid, theme: { ...valid.theme, primary: { ...valid.theme.primary, r: 256 } } }).success, false)
  const duplicateRole = [{ role: 'cover', ref: 'existing' }, { role: 'cover', ref: 'existing' }]
  assert.equal(publishSchema.safeParse({ ...valid, assets: duplicateRole }).success, false)
  const photos = [...Array.from({ length: 10 }, (_, i) => ({ role: `photo-${String(i + 1).padStart(2, '0')}`, ref: 'existing' })), { role: 'cover', ref: 'existing' }]
  assert.equal(publishSchema.safeParse({ ...valid, assets: photos }).success, false)
})

test('image sanitization transcodes and strips image metadata', async () => {
  const input = await sharp({ create: { width: 1900, height: 600, channels: 3, background: '#a760ad' } })
    .jpeg().withExif({ IFD0: { Artist: 'Fixture metadata' } }).toBuffer()
  const file = new File([Uint8Array.from(input)], 'test.jpg', { type: 'image/jpeg' })
  const sanitized = await sanitizePhoto(file)
  const output = await sharp(sanitized).metadata()
  assert.equal(output.format, 'webp')
  assert.equal(output.width, 1600)
  assert.equal(output.exif, undefined)
  assert.equal(output.icc, undefined)
  await assert.rejects(sanitizePhoto(new File(['<svg><script/></svg>'], 'bad.png', { type: 'image/png' })), AppError)
  await assert.rejects(validateMusic(new File(['not-audio'], 'bad.mp3', { type: 'audio/mpeg' })), AppError)
})
