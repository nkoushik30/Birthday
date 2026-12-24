import { createServer } from 'node:http'
import { once } from 'node:events'
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises'
import { spawn } from 'node:child_process'
import { setTimeout as sleep } from 'node:timers/promises'
import { MongoClient } from 'mongodb'
import { clockFile, dbPort, fixturePort, mongoBase, mongoDatabase } from './fixture-env.mjs'

await mkdir('.mongodb-test', { recursive: true })
const dbPath = await mkdtemp('.mongodb-test/data-')
const mongo = spawn(process.env.MONGOD_BINARY || 'mongod', [
  '--port', String(dbPort), '--bind_ip', '127.0.0.1', '--dbpath', dbPath,
  '--replSet', 'wishwithme', '--setParameter', 'enableTestCommands=1',
], { stdio: ['ignore', 'ignore', 'inherit'] })
let failure
mongo.on('error', error => { failure = error })
const client = new MongoClient(mongoBase, { serverSelectionTimeoutMS: 1200 })
const admin = client.db('admin')
const stop = async () => {
  await client.close().catch(() => undefined)
  if (mongo.exitCode === null && !failure) {
    mongo.kill('SIGTERM')
    await once(mongo, 'exit')
  }
  await rm(dbPath, { force: true, recursive: true })
}
process.once('SIGTERM', () => void stop().finally(() => process.exit(0)))
process.once('SIGINT', () => void stop().finally(() => process.exit(0)))

async function waitFor(check) {
  let last
  for (let i = 0; i < 28; i++) {
    if (failure || mongo.exitCode !== null) throw failure ?? new Error('mongod exited.')
    try { if (await check()) return } catch (error) { last = error }
    await sleep(250)
  }
  throw last ?? new Error('MongoDB did not become ready.')
}
try {
  await waitFor(async () => (await admin.command({ ping: 1 })).ok === 1)
  await admin.command({ replSetInitiate: { _id: 'wishwithme', members: [{ _id: 0, host: `127.0.0.1:${dbPort}` }] } })
  await waitFor(async () => (await admin.command({ hello: 1 })).isWritablePrimary)
  await writeFile(clockFile, '0')
} catch (error) {
  await stop()
  throw error
}
const config = client.db(mongoDatabase).collection('birthdays')
const media = client.db(mongoDatabase).collection('birthday_media')
createServer(async (req, res) => {
  if (req.url !== '/control') return res.writeHead(404).end()
  try {
    if (req.method === 'POST') {
      const chunks = []
      for await (const chunk of req) chunks.push(chunk)
      const data = JSON.parse(Buffer.concat(chunks).toString())
      if (data.reset) {
        await admin.command({ configureFailPoint: 'failCommand', mode: 'off' })
        await Promise.all([config.deleteMany({}), media.deleteMany({})])
        await writeFile(clockFile, '0')
      }
      if (typeof data.failWrites === 'boolean') {
        await admin.command(data.failWrites ? {
          configureFailPoint: 'failCommand', mode: { times: 1 }, data: { failCommands: ['insert'], errorCode: 2 },
        } : { configureFailPoint: 'failCommand', mode: 'off' })
      }
      if (typeof data.offset === 'number') await writeFile(clockFile, String(data.offset))
    }
    const counts = { birthdays: await config.countDocuments(), media: await media.countDocuments() }
    res.writeHead(200, { 'Content-Type': 'application/json' }).end(JSON.stringify(counts))
  } catch (error) {
    console.error('MongoDB test fixture failed:', error)
    res.writeHead(500).end()
  }
}).listen(fixturePort, '127.0.0.1')
