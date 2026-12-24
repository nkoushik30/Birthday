import { BlobPreconditionFailedError, copy, del, get, list, put } from '@vercel/blob'
import { AppError, isExpired, LIFETIME, newBirthdayId, randomId, signedExpiry } from './access'
import { assetFilename, birthdayId, publishSchema, shortId, type SavedBirthday } from './model'
import type { z } from 'zod'

const prefixes = { birthdays: 'birthdays/', staging: 'staging/' }
const privateAccess = 'private' as const
const grace = 2 * 60 * 60 * 1000
const folderKey = (id: string) => id.split('.')[0]
const birthdayPath = (id: string) => prefixes.birthdays + folderKey(id) + '/'
const configPath = (id: string) => birthdayPath(id) + 'config.json'
const tempPath = (ref: string, role: string) => `${prefixes.staging}${ref}/${assetFilename(role)}`
export const typeFor = (role: string) => role === 'music' ? 'audio/mpeg' : 'image/webp'
export const storageReady = () => Boolean(process.env.BLOB_READ_WRITE_TOKEN || process.env.BLOB_STORE_ID)
const options = (contentType: string) => ({ access: privateAccess, contentType, cacheControlMaxAge: 60, abortSignal: AbortSignal.timeout(18_000) })
const getPrivate = (path: string, useCache: boolean) => get(path, { access: privateAccess, useCache, abortSignal: AbortSignal.timeout(10_000) })

export async function stage(role: string, content: Buffer) {
  const ref = randomId()
  await put(tempPath(ref, role), Buffer.from(content), { ...options(typeFor(role)), ttlDays: 1 })
  return ref
}
async function readConfig(path: string) {
  const result = await getPrivate(path, false)
  if (!result || result.statusCode !== 200) return null
  const config = await new Response(result.stream).json() as SavedBirthday
  return { config, etag: result.blob.etag, url: result.blob.url }
}
export async function loadBirthday(id: string) {
  if (!birthdayId.test(id) || !storageReady()) return null
  const entry = await readConfig(configPath(id))
  return entry?.config.id === id ? entry : null
}
export async function activeBirthday(id: string) {
  const entry = await loadBirthday(id)
  if (entry) {
    if (isExpired(entry.config.expiresAt)) throw new AppError(410, 'This birthday surprise has completed its journey.')
    return entry
  }
  const expiry = signedExpiry(id)
  if (expiry !== null && Date.now() >= expiry) throw new AppError(410, 'This birthday surprise has completed its journey.')
  throw new AppError(404, 'Birthday surprise not found.')
}

async function* scan(prefix: string) {
  let cursor: string | undefined
  do {
    const page = await list({ prefix, cursor, limit: 1000, abortSignal: AbortSignal.timeout(18_000) })
    yield* page.blobs
    cursor = page.hasMore ? page.cursor : undefined
  } while (cursor)
}
async function remove(paths: string[]) {
  for (let offset = 0; offset < paths.length; offset += 100) await del(paths.slice(offset, offset + 100), { abortSignal: AbortSignal.timeout(18_000) })
}
async function removeFolder(prefix: string, olderThan = Infinity) {
  const paths: string[] = []
  for await (const blob of scan(prefix)) {
    if (blob.uploadedAt.getTime() < olderThan && !blob.pathname.endsWith('/config.json')) paths.push(blob.url)
  }
  await remove(paths)
  return paths.length
}
export async function listBirthdays() {
  if (!storageReady()) return []
  const configs: SavedBirthday[] = []
  let paths: string[] = []
  const read = async () => {
    const entries = await Promise.all(paths.map(readConfig))
    for (const entry of entries) if (entry) configs.push(entry.config)
    paths = []
  }
  for await (const blob of scan(prefixes.birthdays)) {
    if (!/^birthdays\/[\w-]{24}\/config\.json$/.test(blob.pathname)) continue
    paths.push(blob.pathname)
    if (paths.length === 8) await read()
  }
  await read()
  return configs.sort((a, b) => b.createdAt.localeCompare(a.createdAt))
}

export async function publishBirthday(input: z.infer<typeof publishSchema>) {
  if (!storageReady()) throw new AppError(503, 'Connect a private Vercel Blob store before publishing.')
  const { assets: refs, edit, duplicate, ...fields } = input
  const source = edit || duplicate ? await activeBirthday(edit?.id ?? duplicate!) : null
  if (edit && source?.etag !== edit.version) throw new AppError(409, 'This surprise changed in another window. Reload before saving.')
  const key = edit ? folderKey(edit.id) : randomId()
  const revision = randomId()
  const destination = birthdayPath(key) + (edit ? `revisions/${revision}/` : '')
  const assets: SavedBirthday['assets'] = {}
  const copied: string[] = []
  let writingConfig = false
  try {
    // Wait for all in-flight copies before attempting rollback.
    const results = await Promise.allSettled(refs.map(async ({ role, ref }) => {
      const origin = ref === 'existing' ? source?.config.assets[role] : tempPath(ref, role)
      if (!origin) throw new AppError(422, 'One of the photos is no longer available.')
      if (edit && ref === 'existing') {
        assets[role] = origin
        return
      }
      if (ref !== 'existing') {
        const staged = await getPrivate(origin, false)
        if (!staged || staged.statusCode !== 200) throw new AppError(422, 'An upload is missing. Select the file again.')
        await staged.stream.cancel()
      }
      const path = destination + assetFilename(role)
      const media = await copy(origin, path, options(typeFor(role)))
      copied.push(media.url)
      assets[role] = path
    }))
    const rejected = results.find(result => result.status === 'rejected')
    if (rejected?.status === 'rejected') throw rejected.reason
    if (source && isExpired(source.config.expiresAt)) throw new AppError(410, 'This surprise expired while saving.')
    const createdAt = Date.now()
    const config: SavedBirthday = {
      ...fields, schemaVersion: 1, id: edit?.id ?? newBirthdayId(key, createdAt), revision, assets,
      createdAt: edit && source ? source.config.createdAt : new Date(createdAt).toISOString(),
      expiresAt: edit && source ? source.config.expiresAt : new Date(createdAt + LIFETIME).toISOString(),
    }
    writingConfig = true
    await put(configPath(config.id), JSON.stringify(config), {
      ...options('application/json'), ...(edit && source ? { allowOverwrite: true, ifMatch: source.etag } : {}),
    })
    return config
  } catch (error) {
    const conflict = error instanceof BlobPreconditionFailedError
    // A transport error at commit can be ambiguous. Cleanup can safely remove unreferenced objects later.
    if (!writingConfig || conflict) await remove(copied).catch(() => undefined)
    if (conflict) throw new AppError(409, 'This surprise changed in another window. Reload before saving.')
    throw error
  }
}
export async function readMedia(id: string, role: string) {
  const { config } = await activeBirthday(id)
  const path = config.assets[role]
  if (!path || !path.startsWith(birthdayPath(id))) throw new AppError(404, 'Media not found.')
  const result = await getPrivate(path, true)
  if (isExpired(config.expiresAt)) {
    if (result?.statusCode === 200) await result.stream.cancel()
    throw new AppError(410, 'This birthday surprise has completed its journey.')
  }
  if (!result || result.statusCode !== 200) throw new AppError(404, 'Media not found.')
  return result
}

export async function deleteBirthday(id: string) {
  const entry = await loadBirthday(id)
  if (!entry) throw new AppError(404, 'Birthday surprise not found.')
  try { await del(entry.url, { ifMatch: entry.etag, abortSignal: AbortSignal.timeout(18_000) }) }
  catch (error) {
    if (error instanceof BlobPreconditionFailedError) throw new AppError(409, 'This surprise changed. Reload and try again.')
    throw error
  }
  await removeFolder(birthdayPath(id))
}

export async function cleanup(now = Date.now()) {
  if (!storageReady()) throw new AppError(503, 'Private Blob storage is not connected.')
  const groups = new Map<string, { url: string; pathname: string; uploadedAt: Date }[]>()
  for await (const blob of scan(prefixes.birthdays)) {
    const key = blob.pathname.split('/')[1]
    if (!shortId.test(key)) continue
    const group = groups.get(key) ?? []
    group.push(blob)
    groups.set(key, group)
  }
  let expired = 0
  let objects = await removeFolder(prefixes.staging, now - grace)
  for (const [key, blobs] of groups) {
    const entry = await readConfig(configPath(key))
    if (entry && isExpired(entry.config.expiresAt, now)) {
      try { await del(entry.url, { ifMatch: entry.etag, abortSignal: AbortSignal.timeout(18_000) }) }
      catch (error) {
        if (error instanceof BlobPreconditionFailedError) continue
        throw error
      }
      expired++
      objects += await removeFolder(birthdayPath(key))
      continue
    }
    const inUse = new Set(Object.values(entry?.config.assets ?? {}))
    const unused = blobs.filter(blob => !blob.pathname.endsWith('/config.json')
      && !inUse.has(blob.pathname) && blob.uploadedAt.getTime() < now - grace)
    await remove(unused.map(blob => blob.url))
    objects += unused.length
  }
  return { expired, objects }
}
