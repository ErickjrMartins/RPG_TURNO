import { createHash } from 'node:crypto'
import { readdir, readFile, writeFile } from 'node:fs/promises'
import { join, relative, sep } from 'node:path'

const root = 'dist'
const files = (await readdir(root, { recursive: true, withFileTypes: true }))
  .filter((entry) => entry.isFile() && entry.name !== 'service-worker.js')
  .map((entry) => relative(root, join(entry.parentPath, entry.name)).split(sep).join('/'))
  .sort()
const hash = createHash('sha256')
hash.update(await readFile(new URL(import.meta.url)))
for (const file of files) {
  hash.update(file)
  hash.update(await readFile(join(root, file)))
}
const revision = hash.digest('hex').slice(0, 16)
const source = `const scope = new URL(self.registration.scope)
const prefix = 'reinos-da-aurora:' + scope.href + ':'
const cacheName = prefix + ${JSON.stringify(revision)}
const paths = ${JSON.stringify(files.filter((file) => file !== 'index.html'))}
const assets = new Set(paths.map((path) => new URL(path, scope).href))
const home = scope.href
const homeAlias = new URL('index.html', scope)

self.addEventListener('install', (event) => {
  // Sites redirects /index.html. Cache the canonical document without a redirect.
  const document = new Request(home, { cache: 'reload', redirect: 'error' })
  event.waitUntil(caches.open(cacheName).then(async (cache) => {
    await cache.addAll([document, ...paths])
    const legacy = await caches.match(homeAlias.href).catch(() => undefined)
    // Replace a broken worker even if a tab is still stuck on its navigation.
    if (legacy?.redirected) await self.skipWaiting()
  }))
})

self.addEventListener('activate', (event) => {
  event.waitUntil(caches.keys().then(async (keys) => {
    await Promise.all(keys.filter((key) => key.startsWith(prefix) && key !== cacheName).map((key) => caches.delete(key)))
    await self.clients.claim()
  }))
})

async function navigate(request) {
  try {
    return await fetch(request)
  } catch (error) {
    const cached = await caches.match(home, { cacheName })
    if (cached) return cached
    throw error
  }
}

async function assetResponse(request) {
  // Media elements may request just part of a cached MP3, including when offline.
  const cached = await caches.match(request, { cacheName, ignoreVary: true }).catch(() => undefined)
  if (!cached) return fetch(request)
  const range = request.url.endsWith('.mp3') && /^bytes=([0-9]*)-([0-9]*)$/.exec(request.headers.get('range') ?? '')
  if (!range || (!range[1] && !range[2])) return cached
  const data = await cached.arrayBuffer()
  const size = data.byteLength
  const start = range[1] ? Number(range[1]) : Math.max(0, size - Number(range[2]))
  const end = range[1] && range[2] ? Math.min(size - 1, Number(range[2])) : size - 1
  if (start > end || start >= size) return new Response(null, {
    status: 416, headers: { 'Content-Range': 'bytes */' + size },
  })
  return new Response(data.slice(start, end + 1), {
    status: 206,
    headers: {
      'Content-Type': cached.headers.get('Content-Type') ?? 'audio/mpeg',
      'Content-Length': String(end - start + 1),
      'Content-Range': 'bytes ' + start + '-' + end + '/' + size,
      'Accept-Ranges': 'bytes',
    },
  })
}

self.addEventListener('fetch', (event) => {
  const { request } = event
  if (request.method !== 'GET') return
  const url = new URL(request.url)
  if (request.mode === 'navigate' && url.origin === scope.origin && [scope.pathname, homeAlias.pathname].includes(url.pathname)) {
    event.respondWith(navigate(request))
    return
  }
  if (assets.has(request.url)) {
    // Build assets are identical for every Origin. Module requests can include that header while precaching does not.
    event.respondWith(assetResponse(request))
  }
})
`
await writeFile(join(root, 'service-worker.js'), source)
console.log(`Modo offline preparado com ${files.length} arquivos da build.`)
