import { existsSync, mkdirSync, readFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { DatabaseSync } from 'node:sqlite'

export async function createBalanceMiddleware(admin) {
  const bundle = new URL('../work/balance-server/studio-api.mjs', import.meta.url)
  if (!existsSync(bundle)) return (_request, _response, next) => next()
  const { handleBalanceRequest, balanceBodyLimit, activeBalancePath, adminBalancePath } = await import(bundle.href)
  const filename = resolve(process.env.AURORA_BALANCE_DB ?? 'work/balance.sqlite')
  let storage
  if (admin || existsSync(filename)) {
    if (admin) mkdirSync(dirname(filename), { recursive: true })
    const sqlite = new DatabaseSync(filename, { readOnly: !admin, timeout: 5000 })
    if (admin && !sqlite.prepare("SELECT 1 FROM sqlite_master WHERE name = 'balance_versions'").get()) {
      sqlite.exec(readFileSync(new URL('../drizzle/0000_balance_versions.sql', import.meta.url), 'utf8'))
    }
    storage = {
      prepare(sql) {
        const statement = sqlite.prepare(sql)
        const wrapped = (args) => ({
          bind: (...bound) => wrapped(bound), first: async () => statement.get(...args) ?? null,
          all: async () => ({ results: statement.all(...args) }), run: async () => ({ meta: { changes: Number(statement.run(...args).changes) } }),
        })
        return wrapped([])
      },
    }
  }

  return async (request, response, next) => {
    const path = request.url?.split('?')[0]
    if (path !== activeBalancePath && path !== adminBalancePath && path !== `${adminBalancePath}/access`) return next()
    const loopback = /^(?:127\.0\.0\.1|localhost)(?::\d{1,5})?$/i.test(request.headers.host ?? '')
      && ['127.0.0.1', '::1', '::ffff:127.0.0.1'].includes(request.socket.remoteAddress)
    const actor = admin && loopback ? 'Administrador local' : null
    if (!actor && request.method === 'POST') {
      response.writeHead(403, { 'Cache-Control': 'no-store' }).end()
      return
    }
    const parts = []
    let size = 0
    if (request.method === 'POST') for await (const part of request) {
      size += part.length
      if (size > balanceBodyLimit) { response.writeHead(413, { 'Cache-Control': 'no-store' }).end(); return }
      parts.push(part)
    }
    const url = new URL(`http://${request.headers.host ?? 'localhost'}${request.url}`)
    const result = await handleBalanceRequest(new Request(url, {
      method: request.method, headers: request.headers,
      body: request.method === 'POST' ? Buffer.concat(parts) : undefined,
    }), actor, storage)
    response.writeHead(result.status, Object.fromEntries(result.headers)).end(await result.text())
  }
}
