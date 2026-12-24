import { Binary, MongoClient, type Collection } from 'mongodb'
import type { z } from 'zod'
import { AppError, isExpired, LIFETIME, newBirthdayId, randomId, signedExpiry } from './access'
import { birthdayId, publishSchema, type SavedBirthday } from './model'

type BirthdayRecord = { _id: string; purgeAt: Date; config: SavedBirthday }
type MediaRecord = { _id: string; birthday: string | null; role: string; purgeAt: Date; data: Binary }

const STAGING_LIFETIME = 2 * 60 * 60 * 1000
const CONNECTION_OPTIONS = {
  appName: 'wishwithme',
  maxPoolSize: 10,
  maxIdleTimeMS: 60_000,
  serverSelectionTimeoutMS: 8_000,
  connectTimeoutMS: 8_000,
}
type Store = {
  client: MongoClient
  birthdays: Collection<BirthdayRecord>
  media: Collection<MediaRecord>
}
let connection: Promise<Store> | undefined

export const storageReady = () => Boolean(process.env.MONGODB_URI)
export const typeFor = (role: string) => role === 'music' ? 'audio/mpeg' : 'image/webp'
const notFound = () => new AppError(404, 'Birthday surprise not found.')
const expired = () => new AppError(410, 'This birthday surprise has completed its journey.')
const conflict = () => new AppError(409, 'This surprise changed in another window. Reload before saving.')

async function store() {
  const uri = process.env.MONGODB_URI
  if (!uri) throw new AppError(503, 'Connect MongoDB Atlas before publishing.')
  if (!connection) {
    const client = new MongoClient(uri, CONNECTION_OPTIONS)
    connection = (async () => {
      await client.connect()
      const db = client.db(process.env.MONGODB_DATABASE || 'wishwithme')
      const birthdays = db.collection<BirthdayRecord>('birthdays')
      const media = db.collection<MediaRecord>('birthday_media')
      await Promise.all([
        birthdays.createIndex({ purgeAt: 1 }, { expireAfterSeconds: 0 }),
        media.createIndexes([
          { key: { purgeAt: 1 }, expireAfterSeconds: 0 },
          { key: { birthday: 1 }, name: 'media_by_birthday' },
        ]),
      ])
      return { client, birthdays, media }
    })().catch(async (error: unknown) => {
      await client.close().catch(() => undefined)
      connection = undefined
      throw error
    })
  }
  return connection
}

export async function stage(role: string, content: Buffer) {
  const { media } = await store()
  const ref = randomId()
  await media.insertOne({
    _id: ref, birthday: null, role, data: new Binary(content),
    purgeAt: new Date(Date.now() + STAGING_LIFETIME),
  })
  return ref
}
export async function loadBirthday(id: string) {
  if (!birthdayId.test(id) || !storageReady()) return null
  const { birthdays } = await store()
  const entry = await birthdays.findOne({ _id: id })
  return entry ? { config: entry.config, etag: entry.config.revision } : null
}
export async function activeBirthday(id: string) {
  const expiry = signedExpiry(id)
  if (expiry !== null && Date.now() >= expiry) throw expired()
  const entry = await loadBirthday(id)
  if (!entry) throw notFound()
  if (isExpired(entry.config.expiresAt)) throw expired()
  return entry
}

export async function listBirthdays() {
  if (!storageReady()) return []
  const { birthdays } = await store()
  return (await birthdays.find().sort({ 'config.createdAt': -1 }).toArray()).map(record => record.config)
}

export async function publishBirthday(input: z.infer<typeof publishSchema>) {
  const { client, birthdays, media } = await store()
  const { assets: refs, edit, duplicate, ...fields } = input
  const originalId = edit?.id ?? duplicate
  return client.withSession(session => session.withTransaction(async () => {
    const source = originalId ? await birthdays.findOne({ _id: originalId }, { session }) : null
    if (originalId) {
      const expiry = signedExpiry(originalId)
      if (expiry !== null && Date.now() >= expiry) throw expired()
      if (!source) throw notFound()
      if (isExpired(source.config.expiresAt)) throw expired()
      if (edit && source.config.revision !== edit.version) throw conflict()
    }

    const assets: SavedBirthday['assets'] = {}
    const needsCopy = new Map<string, { from: string; birthday: string | null }>()
    for (const { role, ref } of refs) {
      if (ref === 'existing') {
        const previous = source?.config.assets[role]
        if (!source || !previous) throw new AppError(422, 'One of the published photos is no longer available.')
        if (edit) assets[role] = previous
        else needsCopy.set(role, { from: previous, birthday: source._id })
      } else {
        needsCopy.set(role, { from: ref, birthday: null })
      }
    }
    const copies = needsCopy.size
      ? await media.find({ _id: { $in: [...needsCopy.values()].map(({ from }) => from) } }, { session }).toArray()
      : []
    const byId = new Map(copies.map(record => [record._id, record]))
    const createdAt = Date.now()
    if (source && isExpired(source.config.expiresAt, createdAt)) throw expired()
    const id = edit?.id ?? newBirthdayId(randomId(), createdAt)
    const expiresAt = edit && source ? source.config.expiresAt : new Date(createdAt + LIFETIME).toISOString()
    const purgeAt = new Date(expiresAt)
    const pending: MediaRecord[] = []
    for (const [role, { from, birthday }] of needsCopy) {
      const record = byId.get(from)
      if (!record || record.role !== role || record.birthday !== birthday || record.purgeAt.getTime() <= createdAt) {
        throw new AppError(422, 'A photo or audio upload is missing or expired. Select the file again.')
      }
      const key = randomId()
      pending.push({ _id: key, birthday: id, role, purgeAt, data: record.data })
      assets[role] = key
    }
    const config: SavedBirthday = {
      ...fields, schemaVersion: 1, id, assets, revision: randomId(),
      createdAt: edit && source ? source.config.createdAt : new Date(createdAt).toISOString(),
      expiresAt,
    }

    if (edit) {
      const result = await birthdays.updateOne({ _id: id, 'config.revision': edit.version }, { $set: { config } }, { session })
      if (result.matchedCount !== 1) throw conflict()
    } else {
      await birthdays.insertOne({ _id: id, config, purgeAt }, { session })
    }
    if (pending.length) await media.insertMany(pending, { session })
    if (edit) await media.deleteMany({ birthday: id, _id: { $nin: Object.values(assets) } }, { session })
    return config
  }, { maxCommitTimeMS: 8_000 }))
}

export async function readMedia(id: string, role: string) {
  const { config } = await activeBirthday(id)
  const key = config.assets[role]
  if (!key) throw new AppError(404, 'Media not found.')
  const { media } = await store()
  const result = await media.findOne({ _id: key, birthday: id, role })
  if (isExpired(config.expiresAt)) throw expired()
  if (!result) throw new AppError(404, 'Media not found.')
  return { data: Uint8Array.from(result.data.value()), expiresAt: config.expiresAt }
}

export async function deleteBirthday(id: string) {
  if (!birthdayId.test(id)) throw notFound()
  const { client, birthdays, media } = await store()
  await client.withSession(session => session.withTransaction(async () => {
    const result = await birthdays.deleteOne({ _id: id }, { session })
    if (result.deletedCount !== 1) throw notFound()
    await media.deleteMany({ birthday: id }, { session })
  }, { maxCommitTimeMS: 8_000 }))
}

export async function cleanup(now = Date.now()) {
  const { birthdays, media } = await store()
  const deadline = new Date(now)
  const [records, objects] = await Promise.all([
    birthdays.deleteMany({ purgeAt: { $lte: deadline } }),
    media.deleteMany({ purgeAt: { $lte: deadline } }),
  ])
  return { expired: records.deletedCount, objects: objects.deletedCount }
}
