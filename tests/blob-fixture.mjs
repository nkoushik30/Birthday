// A protocol fixture for automated tests. The application still executes the official Blob SDK.
import { createServer } from 'node:http'
import { mkdir, writeFile } from 'node:fs/promises'
import { fixturePort, storeHost, token, clockFile } from './fixture-env.mjs'
const blobs = new Map()
let sequence = 0
let failWrites = false
function pathname(value) { return value.startsWith('https://') ? new URL(value).pathname.slice(1) : value }
function meta(key, blob) {
  return {
    pathname: key, size: blob.body.length, contentType: blob.type, etag: blob.tag, uploadedAt: blob.uploadedAt,
    url: `${storeHost}/${key}`, downloadUrl: `${storeHost}/${key}?download=1`, contentDisposition: 'inline',
  }
}
function json(res, data, status = 200) {
  res.writeHead(status, { 'Content-Type': 'application/json' }).end(JSON.stringify(data))
}
async function body(req) {
  const chunks = []
  for await (const chunk of req) chunks.push(chunk)
  return Buffer.concat(chunks)
}
const setClock = offset => writeFile(clockFile, String(offset))
await mkdir('.blob-test', { recursive: true })
await setClock(0)
createServer(async (req, res) => {
  const url = new URL(req.url, 'http://fixture')
  const { searchParams: q } = url
  if (url.pathname === '/control') {
    if (req.method === 'POST') {
      const data = JSON.parse((await body(req)).toString())
      if (data.reset) { blobs.clear(); failWrites = false; await setClock(0) }
      if (typeof data.failWrites === 'boolean') failWrites = data.failWrites
      if (typeof data.offset === 'number') await setClock(data.offset)
    }
    return json(res, { paths: [...blobs.keys()].sort() })
  }
  if (req.headers.authorization !== `Bearer ${token}`) return json(res, { error: { code: 'forbidden' } }, 403)
  if (url.pathname.startsWith('/object/')) {
    const blob = blobs.get(url.pathname.slice('/object/'.length))
    if (!blob) return res.writeHead(404).end()
    return res.writeHead(200, {
      'Content-Type': blob.type, 'Content-Length': blob.body.length, ETag: blob.tag, 'Last-Modified': new Date(blob.uploadedAt).toUTCString(),
    }).end(blob.body)
  }
  if (req.method === 'GET') {
    const prefix = q.get('prefix') ?? ''
    const found = [...blobs.entries()].filter(([key]) => key.startsWith(prefix))
    return json(res, { blobs: found.map(([key, blob]) => meta(key, blob)), hasMore: false })
  }
  if (req.method === 'PUT') {
    if (failWrites) return json(res, { error: { code: 'service_unavailable' } }, 503)
    if (req.headers['x-vercel-blob-access'] !== 'private') return json(res, { error: { code: 'bad_request' } }, 400)
    const key = q.get('pathname')
    const current = blobs.get(key)
    const match = req.headers['x-if-match']
    if ((match && current?.tag !== match) || (current && req.headers['x-allow-overwrite'] !== '1')) {
      return json(res, { error: { code: 'precondition_failed' } }, 412)
    }
    const origin = q.get('fromUrl')
    const source = origin ? blobs.get(pathname(origin)) : undefined
    if (origin && !source) return json(res, { error: { code: 'not_found' } }, 404)
    const blob = {
      body: source?.body ?? await body(req), type: req.headers['x-content-type'] ?? 'application/octet-stream',
      tag: `"fixture-${++sequence}"`, uploadedAt: new Date().toISOString(),
    }
    blobs.set(key, blob)
    return json(res, meta(key, blob))
  }
  if (url.pathname === '/delete' && req.method === 'POST') {
    const { urls } = JSON.parse((await body(req)).toString())
    const match = req.headers['x-if-match']
    if (match && blobs.get(pathname(urls[0]))?.tag !== match) {
      return json(res, { error: { code: 'precondition_failed' } }, 412)
    }
    for (const url of urls) blobs.delete(pathname(url))
    return json(res, {})
  }
  return res.writeHead(405).end()
}).listen(fixturePort, '127.0.0.1')
