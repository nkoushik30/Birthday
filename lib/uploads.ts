import sharp from 'sharp'
import { AppError } from './access'

export const MAX_UPLOAD = 4_000_000
const inputFormats = new Set(['jpeg', 'png', 'webp', 'avif', 'heif'])
export async function sanitizePhoto(file: File) {
  try {
    const bytes = Buffer.from(await file.arrayBuffer())
    const image = sharp(bytes, { limitInputPixels: 40_000_000, failOn: 'warning' })
    const metadata = await image.metadata()
    if (!inputFormats.has(metadata.format ?? '') || (metadata.format === 'heif' && metadata.compression !== 'av1')
      || (metadata.pages ?? 1) > 1 || !metadata.width || !metadata.height) throw new Error('Invalid format')
    return await image.rotate().resize({ width: 1600, height: 1600, fit: 'inside', withoutEnlargement: true })
      .webp({ quality: 83, effort: 4 }).toBuffer()
  } catch {
    throw new AppError(422, 'Use a valid, still JPEG, PNG, WebP or AVIF photo under 40 megapixels.')
  }
}
export async function validateMusic(file: File) {
  const bytes = Buffer.from(await file.arrayBuffer())
  // Skip an ID3v2 tag if present, then validate an MPEG Layer III frame header.
  let at = 0
  if (bytes.subarray(0, 3).toString() === 'ID3' && bytes.length >= 10) {
    at = 10 + ((bytes[6] & 127) << 21) + ((bytes[7] & 127) << 14) + ((bytes[8] & 127) << 7) + (bytes[5] & 16 ? 10 : 0)
  }
  const first = bytes[at]
  const second = bytes[at + 1]
  const third = bytes[at + 2]
  if (first !== 255 || (second & 0xe0) !== 0xe0 || (second & 0x18) === 8
    || (second & 6) !== 2 || (third & 0xf0) === 0xf0 || (third & 0xf0) === 0
    || (third & 12) === 12 || bytes.length - at < 128) {
    throw new AppError(422, 'Upload a valid MP3 file.')
  }
  return bytes
}
