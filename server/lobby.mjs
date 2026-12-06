import { readFileSync } from 'node:fs'
import { DatabaseSync } from 'node:sqlite'

export function lobbyStorage() {
  const sqlite = new DatabaseSync(':memory:')
  for (const migration of ['0002_lobby_rooms.sql', '0003_lobby_state.sql', '0004_coop_rewards.sql']) {
    sqlite.exec(readFileSync(new URL(`../drizzle/${migration}`, import.meta.url), 'utf8'))
  }
  return {
    prepare(sql) {
      const statement = sqlite.prepare(sql)
      const bind = (args) => ({
        bind: (...bound) => bind(bound),
        first: async () => statement.get(...args) ?? null,
        run: async () => statement.run(...args),
      })
      return bind([])
    },
  }
}

export function createLobbyMiddleware({ handleLobby, lobbyPath, lobbyBodyLimit }) {
  const storage = lobbyStorage()
  return async (request, response, next) => {
    if (request.url?.split('?')[0] !== lobbyPath) return next()
    const parts = []
    let length = 0
    if (request.method === 'POST') for await (const part of request) {
      length += part.length
      if (length > lobbyBodyLimit) {
        return response.writeHead(413, { 'Cache-Control': 'no-store' }).end()
      }
      parts.push(part)
    }
    const url = new URL(request.url, `http://${request.headers.host ?? 'localhost'}`)
    const result = await handleLobby(new Request(url, {
      method: request.method, headers: request.headers,
      body: request.method === 'POST' ? Buffer.concat(parts) : undefined,
    }), undefined, storage)
    response.writeHead(result.status, Object.fromEntries(result.headers)).end(await result.text())
  }
}
