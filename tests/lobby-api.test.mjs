import { expect, it } from 'vitest'
import worker from '../server/sites-worker.mjs'
import { lobbyStorage } from '../server/lobby.mjs'
import { handleLobby } from '../src/server/lobby-api.ts'
import { lobbySpawns } from '../src/game/plaza-ground.ts'

const origin = 'https://jogo.example.test'
const hero = { name: 'Lina do Santuário', classId: 'warrior', presentation: 'feminine', level: 18 }
const token = (number) => number.toString(16).padStart(32, '0')
const request = (body, id, requestOrigin = origin) => new Request(origin + '/api/lobby', {
  method: 'POST', body: JSON.stringify(body), headers: {
    'Content-Type': 'application/json', Origin: requestOrigin,
    ...(id ? { 'oai-authenticated-user-id': id } : {}),
  },
})

function fixture() {
  const db = lobbyStorage()
  let now = 50_000
  const send = (action, player, fields = {}) => handleLobby(
    request({ action, token: token(player), hero, ...fields }), `jogador-${player}`, db, () => now)
  return { send, advance: (ms) => { now += ms } }
}

it('ocupa quatro vagas atomicamente e separa as salas', async () => {
  const { send } = fixture()
  const created = await send('create', 1)
  expect(created.status).toBe(200)
  const { room, players: [leader] } = await created.json()
  expect(leader).toMatchObject({ slot: 0, ...lobbySpawns[0], ...hero })
  expect(leader).not.toHaveProperty('token')
  expect(leader).not.toHaveProperty('account')
  const attempts = await Promise.all([2, 3, 4, 5].map((player) => send('join', player, { room })))
  expect(attempts.map(({ status }) => status).sort()).toEqual([200, 200, 200, 409])
  const { players } = await (await send('sync', 1, { room })).json()
  expect(players.map(({ slot }) => slot)).toEqual([0, 1, 2, 3])
  for (const { slot, x, y } of players) expect({ x, y }).toEqual(lobbySpawns[slot])

  const isolated = await (await send('create', 6)).json()
  expect(isolated.room).not.toBe(room)
  expect(isolated.players).toHaveLength(1)
  expect((await send('sync', 6, { room })).status).toBe(410)
  expect((await send('join', 1, { room, token: token(7) })).status).toBe(409)
  expect((await send('leave', 6, { room, token: token(1) })).status).toBe(410)
})

it('valida posição e velocidade e devolve a direção para os outros jogadores', async () => {
  const { send, advance } = fixture()
  const { room, self } = await (await send('create', 1)).json()
  await send('join', 2, { room })
  expect((await send('sync', 1, { room, pose: { x: -1, y: .7, direction: -1 } })).status).toBe(400)
  advance(150)
  await send('sync', 1, { room, pose: { x: 1, y: .64, direction: 1 } })
  const current = (await (await send('sync', 2, { room })).json()).players.find(({ id }) => id === self)
  expect(current.x).toBeGreaterThan(.30)
  expect(current.x).toBeLessThanOrEqual(.40)
  await send('sync', 1, { room, pose: { x: 1, y: .64, direction: 1 } })
  const throttled = (await (await send('sync', 1, { room })).json()).players.find(({ id }) => id === self)
  expect(throttled.x).toBe(current.x)
  advance(550)
  await send('sync', 1, { room, pose: { x: .30, y: .64, direction: -1 } })
  expect((await (await send('sync', 2, { room })).json()).players.find(({ id }) => id === self)).toMatchObject({ x: .30, direction: -1 })
})

it('mantém a vaga para reconectar, reaproveita vagas expiradas e fecha a sala vazia', async () => {
  const { send, advance } = fixture()
  const { room } = await (await send('create', 1)).json()
  const guest = await (await send('join', 2, { room })).json()
  advance(9000)
  expect((await (await send('sync', 1, { room })).json()).players.find(({ id }) => id === guest.self).connected).toBe(false)
  const resumed = await (await send('sync', 2, { room })).json()
  expect(resumed.self).toBe(guest.self)
  expect(resumed.players[1]).toMatchObject({ slot: 1, connected: true })

  advance(40_000)
  await send('sync', 1, { room })
  advance(21_000)
  expect((await send('sync', 2, { room })).status).toBe(410)
  const replacement = await (await send('join', 3, { room })).json()
  expect(replacement.players.find(({ id }) => id === replacement.self).slot).toBe(1)
  expect((await send('leave', 3, { room })).status).toBe(200)
  expect((await send('leave', 1, { room })).status).toBe(200)
  expect((await send('join', 4, { room })).status).toBe(410)
})

it('usa a rota autenticada do Sites, valida a origem e mantém os estados privados', async () => {
  const env = { DB: lobbyStorage() }
  const create = { action: 'create', hero, token: token(1) }
  expect((await worker.fetch(request(create), env)).status).toBe(403)
  expect((await worker.fetch(request(create, 'alguém', 'https://outra-origem.test'), env)).status).toBe(403)
  const result = await worker.fetch(request(create, 'alguém'), env)
  expect(result.status).toBe(200)
  expect(result.headers.get('cache-control')).toBe('private, no-store')
  const { room } = await result.json()
  const sync = { action: 'sync', room, token: token(1) }
  expect((await worker.fetch(request(sync, 'outra-conta'), env)).status).toBe(410)
  expect((await worker.fetch(request(sync, 'alguém'), env)).status).toBe(200)
})
