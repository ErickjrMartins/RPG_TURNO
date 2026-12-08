import { expect, it } from 'vitest'
import worker from '../server/sites-worker.mjs'
import { lobbyStorage } from '../server/lobby.mjs'
import { handleLobby } from '../src/server/lobby-api.ts'
import { lobbySpawns } from '../src/game/plaza-ground.ts'
import { lobbyActivityView, lobbySealPositions } from '../src/game/lobby-activity.ts'
import { lobbyBossIntent } from '../src/game/lobby-boss.ts'
import { advanceLobbyBoss, startLobbyBoss } from '../src/server/lobby-boss.ts'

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

it('sincroniza o poder da ficha e cada confirmação sem cancelar a preparação durante a caminhada', async () => {
  const { send, advance } = fixture()
  const { room, self } = await (await send('create', 1, { hero: { ...hero, power: 1250 } })).json()
  expect((await send('join', 2, { room, hero: { ...hero, power: -1 } })).status).toBe(400)
  const guest = await (await send('join', 2, { room })).json()
  const status = async () => (await (await send('sync', 2, { room })).json()).players
  expect(guest.leader).toBe(self)
  expect(guest.players[0]).toMatchObject({ id: self, ready: false, power: 1250 })
  expect((await send('ready', 1, { room, ready: 'true' })).status).toBe(400)
  await send('ready', 1, { room, ready: true })
  await send('ready', 1, { room, ready: true })
  advance(500)
  await send('sync', 1, { room, pose: { x: .39, y: .64, direction: 1 } })
  expect(await status()).toMatchObject([{ id: self, ready: true, x: .39 }, { id: guest.self, ready: false }])
  await send('ready', 1, { room, ready: false })
  expect((await status())[0].ready).toBe(false)
})

it('restringe a gestão ao líder, arbitra transferências concorrentes e libera a vaga removida', async () => {
  const { send } = fixture()
  const { room, self } = await (await send('create', 1)).json()
  const second = await (await send('join', 2, { room })).json()
  const third = await (await send('join', 3, { room })).json()
  expect((await send('transfer', 2, { room, target: second.self })).status).toBe(403)
  expect((await send('remove', 2, { room, target: self })).status).toBe(403)
  const transfers = await Promise.all([second, third].map(({ self: target }) => send('transfer', 1, { room, target })))
  expect(transfers.map(({ status }) => status).sort()).toEqual([200, 403])
  const selection = await transfers.find(({ ok }) => ok).json()
  const leader = selection.leader === second.self ? 2 : 3
  expect((await send('remove', 1, { room, target: selection.leader })).status).toBe(403)
  const removal = await (await send('remove', leader, { room, target: self })).json()
  expect(removal.players.some(({ id }) => id === self)).toBe(false)
  expect((await send('sync', 1, { room })).status).toBe(410)
  const replacement = await (await send('join', 4, { room })).json()
  expect(replacement.players.find(({ id }) => id === replacement.self).slot).toBe(0)
  expect(replacement.leader).toBe(selection.leader)
})

it('troca o líder ausente sem devolver o cargo na reconexão e repassa na saída', async () => {
  const { send, advance } = fixture()
  const { room } = await (await send('create', 1)).json()
  const second = await (await send('join', 2, { room })).json()
  const third = await (await send('join', 3, { room })).json()
  await send('ready', 1, { room, ready: true })
  advance(4000)
  await send('sync', 2, { room })
  await send('sync', 3, { room })
  advance(4100)
  const view = await (await send('sync', 2, { room })).json()
  expect(view.leader).toBe(second.self)
  expect(view.players[0]).toMatchObject({ connected: false, ready: false })
  const resumed = await (await send('sync', 1, { room })).json()
  expect(resumed.leader).toBe(second.self)
  expect(resumed.players[0]).toMatchObject({ connected: true, ready: false })
  expect((await send('transfer', 3, { room, target: third.self })).status).toBe(403)
  expect((await send('leave', 2, { room })).status).toBe(200)
  expect((await (await send('sync', 3, { room })).json()).leader).toBe(resumed.self)
})

it('elege um líder em salas da versão anterior sem precisar migrar o banco', async () => {
  const db = lobbyStorage()
  const now = 30_000
  const id = 'd567f32e-0efc-4e91-a947-e8fb44cc06c0'
  const room = 'W42R7ES2'
  const ticket = token(2)
  const members = [{ ...hero, ...lobbySpawns[2], account: 'player', token: ticket, id, slot: 2, seenAt: now, movedAt: now, direction: 1 }]
  await db.prepare('INSERT INTO lobby_rooms (code, revision, expires_at, members) VALUES (?, ?, ?, ?)').bind(room, 1, now + 60_000, JSON.stringify(members)).run()
  const response = await handleLobby(request({ action: 'sync', room, token: ticket }), 'player', db, () => now)
  expect(await response.json()).toMatchObject({ leader: id, players: [{ id, ready: false }] })
})

it('isola o chat, publica avisos e cancela a saudação quando o participante se move', async () => {
  const { send, advance } = fixture()
  const first = await (await send('create', 1)).json()
  const room = first.room
  await send('join', 2, { room })
  const other = await (await send('create', 3)).json()
  expect((await send('chat', 3, { room, text: 'fora' })).status).toBe(410)
  expect((await send('chat', 1, { room, text: 'a'.repeat(161) })).status).toBe(400)
  await send('ready', 1, { room, ready: true })
  await send('chat', 1, { room, text: '  Vamos em grupo!  ' })
  expect((await send('chat', 1, { room, text: 'cedo demais' })).status).toBe(429)
  const messages = (await (await send('sync', 2, { room })).json()).messages
  expect(messages.map(({ text }) => text)).toEqual(['Lina do Santuário abriu a sala.', 'Lina do Santuário entrou na sala.',
    'Lina do Santuário está pronto.', 'Vamos em grupo!'])
  expect(other.messages).toHaveLength(1)

  await send('emote', 1, { room })
  expect((await (await send('sync', 2, { room })).json()).players[0]).toMatchObject({ id: first.self, ready: true, emote: expect.any(Number) })
  advance(300)
  await send('sync', 1, { room, pose: { x: .37, y: .64, direction: 1 } })
  expect((await (await send('sync', 2, { room })).json()).players[0]).not.toHaveProperty('emote')
  for (let index = 0; index < 26; index++) {
    advance(750)
    await send('chat', 1, { room, text: `Mensagem ${index}` })
    if (index % 4 === 0) await send('sync', 2, { room })
  }
  const retained = (await (await send('sync', 2, { room })).json()).messages
  expect(retained).toHaveLength(24)
  expect(retained.at(-1).text).toBe('Mensagem 25')
  const cursor = retained.at(-1).id
  expect(await (await send('sync', 2, { room, cursor })).json()).toMatchObject({ messageDelta: true, messages: [] })
  advance(750)
  await send('chat', 1, { room, text: 'A próxima' })
  expect(await (await send('sync', 2, { room, cursor })).json()).toMatchObject({
    messageDelta: true, messages: [{ text: 'A próxima' }],
  })
  expect(await (await send('sync', 2, { room, cursor: messages[0].id })).json()).toMatchObject({ messageDelta: false })
})

it('valida a escolha, reseta confirmações antigas e arbitra dois inícios concorrentes', async () => {
  const { send, advance } = fixture()
  const { room } = await (await send('create', 1)).json()
  const selection = { mission: 'convergence', difficulty: 'normal' }
  await send('ready', 1, { room, ready: true })
  const selected = await (await send('select', 1, { room, selection })).json()
  expect(selected.activity.version).toBe(1)
  expect(selected.players[0].ready).toBe(false)
  expect(selected.messages.at(-1).text).toContain('Convergência')
  expect((await send('ready', 1, { room, ready: true, version: 0 })).status).toBe(409)
  await send('ready', 1, { room, ready: true, version: 1 })
  expect((await send('launch', 1, { room, version: 1 })).status).toBe(409)
  await send('join', 2, { room })
  expect((await send('select', 2, { room, selection })).status).toBe(403)
  expect((await send('launch', 1, { room, version: 1 })).status).toBe(409)
  await send('ready', 2, { room, ready: true, version: 1 })
  const launched = await Promise.all([1, 1].map((player) => send('launch', player, { room, version: 1 })))
  expect(launched.map(({ status }) => status).sort()).toEqual([200, 409])
  const { activity } = await launched.find(({ ok }) => ok).json()
  expect(activity.phase).toBe('opening')
  expect(activity.run.participants).toHaveLength(2)
  expect((await send('join', 3, { room })).status).toBe(409)
  expect((await send('seal', 2, { room, run: activity.run.id, node: 0 })).status).toBe(409)
  advance(2400)
  expect((await (await send('sync', 2, { room })).json()).activity).toMatchObject({ phase: 'active', run: { id: activity.run.id } })
})

it('comparte o resultado da atividade e exige duas contribuições na Convergência', async () => {
  const { send, advance } = fixture()
  const { room } = await (await send('create', 1)).json()
  await send('join', 2, { room })
  const selection = { mission: 'convergence', difficulty: 'hard' }
  await send('select', 1, { room, selection })
  for (const player of [1, 2]) await send('ready', player, { room, ready: true, version: 1 })
  const { activity: { run } } = await (await send('launch', 1, { room, version: 1 })).json()
  const seal = (player, node, pose) => send('seal', player, { room, run: run.id, node, pose: { ...pose, direction: 1 } })
  const positions = lobbySealPositions(selection)
  advance(2500)
  expect((await seal(1, 3, lobbySpawns[0])).status).toBe(409)
  for (const [index, position] of positions.slice(0, -1).entries()) {
    advance(700)
    expect((await seal(1, index, position)).status).toBe(200)
    if (index % 3 === 0) await send('sync', 2, { room })
  }
  advance(900)
  await send('sync', 1, { room, pose: { x: .56, y: .73, direction: 1 } })
  advance(700)
  const last = positions.length - 1
  const lone = await seal(1, last, positions[last])
  expect(lone.status).toBe(409)
  expect((await lone.json()).error).toMatch(/Outro participante/)
  expect((await seal(2, last, positions[last])).status).toBe(200)
  expect((await (await send('sync', 1, { room })).json()).activity.phase).toBe('complete')
  expect((await send('seal', 1, { room, run: run.id, node: last })).status).toBe(409)
  const reset = await (await send('reset', 1, { room, run: run.id })).json()
  expect(reset.activity).toMatchObject({ phase: 'waiting', version: 2 })
  expect(reset.players.every(({ ready }) => !ready)).toBe(true)
})

it('permite o Ritual com um jogador e devolve o grupo à preparação após o prazo', async () => {
  const { send, advance } = fixture()
  const { room } = await (await send('create', 1)).json()
  await send('ready', 1, { room, ready: true, version: 0 })
  const { activity: { run } } = await (await send('launch', 1, { room, version: 0 })).json()
  for (let step = 0; step < 10; step++) {
    advance(10_000)
    await send('sync', 1, { room })
  }
  expect((await (await send('sync', 1, { room })).json()).activity.phase).toBe('expired')
  expect((await send('join', 2, { room })).status).toBe(200)
  expect((await (await send('reset', 1, { room, run: run.id })).json()).activity.phase).toBe('waiting')
})

it('resolve o Eco do Custódio no servidor com ataque, defesa, cura e vitória compartilhada', async () => {
  const { send, advance } = fixture()
  const { room } = await (await send('create', 1, { hero: { ...hero, power: 999_999 } })).json()
  await send('select', 1, { room, selection: { mission: 'warden', difficulty: 'normal' } })
  await send('ready', 1, { room, ready: true, version: 1 })
  expect((await send('launch', 1, { room, version: 1 })).status).toBe(409)
  await send('join', 2, { room, hero: { ...hero, name: 'Lua', classId: 'mage' } })
  await send('ready', 2, { room, ready: true, version: 1 })
  const { activity: { run } } = await (await send('launch', 1, { room, version: 1 })).json()
  const fight = (player, round, move) => send('fight', player, { room, run: run.id, round, move })
  expect(run.boss).toMatchObject({ hp: 242, round: 1 })
  expect(run.boss.party.map(({ hp }) => hp)).toEqual([112, 96])
  expect((await fight(1, 1, 'guard')).status).toBe(409)
  advance(2401)
  expect((await fight(3, 1, 'attack')).status).toBe(410)
  expect((await fight(1, 1, 'manipular')).status).toBe(400)
  expect((await fight(1, 1, 'guard')).status).toBe(200)
  expect((await fight(1, 1, 'attack')).status).toBe(409)
  const one = await (await fight(2, 1, 'attack')).json()
  expect(one.activity.run.boss).toMatchObject({ hp: 204, round: 2,
    last: { damage: 38, incoming: 14, healing: 0 }, party: [{ hp: 98 }, { hp: 96 }] })
  expect((await fight(2, 1, 'attack')).status).toBe(409)
  const simultaneous = await Promise.all([fight(1, 2, 'attack'), fight(2, 2, 'support')])
  expect(simultaneous.map(({ status }) => status)).toEqual([200, 200])
  const two = (await (await send('sync', 2, { room })).json()).activity.run.boss
  expect(two).toMatchObject({ hp: 168, round: 3, last: { healing: 14, incoming: 35 } })
  for (const round of [3, 4, 5]) {
    expect((await Promise.all([1, 2].map((player) => fight(player, round, 'attack')))).map(({ status }) => status)).toEqual([200, 200])
  }
  const shared = await Promise.all([1, 2].map(async (player) => (await (await send('sync', player, { room })).json()).activity))
  expect(shared[0]).toEqual(shared[1])
  expect(shared[0]).toMatchObject({ phase: 'complete', run: { id: run.id, boss: { hp: 0, round: 6 } } })
  expect((await fight(1, 6, 'attack')).status).toBe(409)
})

it('aplica defesa automática uma única vez no prazo e mantém a vida de quem reconecta', async () => {
  const { send, advance } = fixture()
  const { room } = await (await send('create', 1)).json()
  await send('join', 2, { room })
  await send('select', 1, { room, selection: { mission: 'warden', difficulty: 'hard' } })
  for (const player of [1, 2]) await send('ready', player, { room, ready: true, version: 1 })
  const { activity: { run } } = await (await send('launch', 1, { room, version: 1 })).json()
  expect(run.boss.maxHp).toBe(331)
  advance(17_400)
  const snapshots = await Promise.all([1, 2].map(async (player) => (await (await send('sync', player, { room })).json()).activity))
  expect(snapshots[0]).toEqual(snapshots[1])
  expect(snapshots[0].run.boss).toMatchObject({ hp: 331, round: 2, last: { incoming: 18 }, party: [{ hp: 94 }, { hp: 112 }] })
  expect(lobbyBossIntent(snapshots[0].run.boss).target.id).toBe(run.participants[0])
  expect((await send('fight', 1, { room, run: run.id, round: 1, move: 'attack' })).status).toBe(409)
  expect((await send('reset', 1, { room, run: run.id })).status).toBe(409)
})

it('registra derrota compartilhada quando a última defesa não impede o abatimento', () => {
  const roster = [{ id: 'um', name: 'Lina', classId: 'warrior' }, { id: 'dois', name: 'Lua', classId: 'mage' }]
  const start = startLobbyBoss('hard', roster, 1000)
  const boss = { ...start, party: start.party.map((fighter, slot) => ({ ...fighter, hp: slot === 0 ? 2 : 0 })) }
  const defeated = advanceLobbyBoss(boss, 'hard', 16_000)
  expect(defeated.last).toMatchObject({ incoming: 2, fallen: ['Lina'] })
  const activity = lobbyActivityView({ mission: 'warden', difficulty: 'hard', version: 1,
    run: { id: 'luta', startsAt: 1000, endsAt: 181_000, participants: roster.map(({ id }) => id), sealed: [], boss: defeated } }, 16_000)
  expect(activity.phase).toBe('defeated')
})


it('aplica técnicas de classe no servidor uma vez por combate', async () => {
  const { send, advance } = fixture()
  const { room } = await (await send('create', 1)).json()
  await send('join', 2, { room, hero: { ...hero, name: 'Ivo', classId: 'archer' } })
  const choice = await (await send('select', 1, { room, selection: { mission: 'warden', difficulty: 'normal' } })).json()
  const { version } = choice.activity
  for (const player of [1, 2]) await send('ready', player, { room, ready: true, version })
  const launched = await (await send('launch', 1, { room, version })).json()
  const run = launched.activity.run.id
  advance(2500)
  const first = await send('fight', 1, { room, run, round: 1, move: 'technique' })
  expect(first.status).toBe(200)
  const second = await send('fight', 2, { room, run, round: 1, move: 'technique' })
  const boss = (await second.json()).activity.run.boss
  expect(boss.last).toMatchObject({ damage: 64, incoming: 23 })
  expect(boss.party.every(({ techniqueUsed }) => techniqueUsed)).toBe(true)
  expect((await send('fight', 1, { room, run, round: 2, move: 'technique' })).status).toBe(409)
  expect((await send('fight', 2, { room, run, round: 2, move: 'attack' })).status).toBe(200)
})
