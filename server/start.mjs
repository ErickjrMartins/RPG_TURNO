import { createServer } from 'node:http'
import { execFile } from 'node:child_process'
import { createReadStream, existsSync } from 'node:fs'
import { stat } from 'node:fs/promises'
import { extname, resolve, sep } from 'node:path'
import { createPlazaMiddleware } from './plaza.mjs'
import { createLocalTestAdminMiddleware } from './test-admin.mjs'
import { createBalanceMiddleware } from './studio.mjs'
import { createLobbyMiddleware } from './lobby.mjs'

const dist = resolve('dist')
const plaza = createPlazaMiddleware()
const windows = process.argv.includes('--windows')
const localAdmin = process.argv.includes('--admin')
const testAdmin = createLocalTestAdminMiddleware(localAdmin)
const studio = await createBalanceMiddleware(localAdmin)
const apiBundle = new URL('../work/balance-server/studio-api.mjs', import.meta.url)
const gameApi = existsSync(apiBundle) ? await import(apiBundle.href) : undefined
const lobby = gameApi?.handleLobby ? createLobbyMiddleware(gameApi) : (_request, _response, next) => next()
const types = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.png': 'image/png',
  '.webp': 'image/webp',
  '.mp3': 'audio/mpeg',
  '.woff2': 'font/woff2',
  '.txt': 'text/plain; charset=utf-8',
}

async function asset(request, response) {
  if (request.method !== 'GET' && request.method !== 'HEAD') { response.writeHead(405).end(); return }
  const pathname = decodeURIComponent(new URL(request.url, 'http://localhost').pathname)
  const file = resolve(dist, pathname === '/' ? 'index.html' : '.' + pathname)
  const type = types[extname(file)]
  if (!file.startsWith(dist + sep) || !type) { response.writeHead(404).end(); return }
  const info = await stat(file).catch(() => null)
  if (!info?.isFile()) { response.writeHead(404).end(); return }
  const headers = { 'Content-Type': type, 'Content-Length': info.size, 'Cache-Control': 'no-cache', 'X-Content-Type-Options': 'nosniff' }
  const audio = type === 'audio/mpeg'
  if (audio) headers['Accept-Ranges'] = 'bytes'
  const range = audio && request.method === 'GET' ? /^bytes=([0-9]*)-([0-9]*)$/.exec(request.headers.range ?? '') : null
  if (range && (range[1] || range[2])) {
    const start = range[1] ? Number(range[1]) : Math.max(0, info.size - Number(range[2]))
    const end = range[1] && range[2] ? Math.min(info.size - 1, Number(range[2])) : info.size - 1
    if (!Number.isSafeInteger(start) || !Number.isSafeInteger(end) || start > end) {
      response.writeHead(416, { 'Content-Range': `bytes */${info.size}`, 'Accept-Ranges': 'bytes' }).end()
      return
    }
    response.writeHead(206, { ...headers, 'Content-Length': end - start + 1, 'Content-Range': `bytes ${start}-${end}/${info.size}` })
    createReadStream(file, { start, end }).on('error', () => response.destroy()).pipe(response)
    return
  }
  response.writeHead(200, headers)
  if (request.method === 'HEAD') { response.end(); return }
  createReadStream(file).on('error', () => response.destroy()).pipe(response)
}

const server = createServer({ requestTimeout: 15_000, headersTimeout: 10_000 }, (request, response) => {
  void studio(request, response, () => testAdmin(request, response, () => plaza(request, response, () => lobby(request, response, () => {
    void asset(request, response).catch(() => response.writeHead(400).end())
  })))).catch(() => { if (!response.headersSent) response.writeHead(400).end() })
})
const port = windows ? 47942 : Number(process.env.PORT ?? 8080)
server.on('error', (error) => {
  console.error(error.code === 'EADDRINUSE'
    ? 'A porta do jogo já está em uso. Feche a janela anterior de Reinos da Aurora e tente novamente.'
    : `Falha ao iniciar Reinos da Aurora. ${error.message}`)
  process.exitCode = 1
})
server.listen(port, windows || localAdmin ? '127.0.0.1' : '0.0.0.0', () => {
  const address = `http://127.0.0.1:${server.address().port}/`
  console.log(`Reinos da Aurora · ${address}${localAdmin ? ' · modo de testes' : ''}`)
  if (windows && process.platform === 'win32') {
    execFile('rundll32.exe', ['url.dll,FileProtocolHandler', address], { windowsHide: true }, (error) => {
      if (error) console.log(`Para jogar, abra ${address} no navegador.`)
    })
  }
})
