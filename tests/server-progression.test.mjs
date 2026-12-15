import { readFileSync } from 'node:fs'
import { DatabaseSync } from 'node:sqlite'
import { expect, it } from 'vitest'
import { balance } from '../src/content/balance/index.ts'
import { bundledBalance, legacyBalance, withBalance } from '../src/content/balance/runtime.ts'
import { startBattle } from '../src/domain/battle.ts'
import { craftingDetails } from '../src/domain/crafting.ts'
import { addRelic, addStock } from '../src/domain/relicary.ts'
import { strengtheningDetails } from '../src/domain/strengthening.ts'
import { handleProgression, progressionPath } from '../src/server/progression-api.ts'
import { campaignReport } from '../src/server/campaign-report.ts'
import { handleLobby } from '../src/server/lobby-api.ts'
import { decodeCampaign } from '../src/server/progression-engine.ts'
import { activeBalancePath, adminBalancePath, handleBalanceRequest } from '../src/studio/api.ts'

const origin = 'https://aurora.example'
const url = origin + progressionPath
const player = 'conta-de-teste'
const create = { name: 'Iara', classId: 'warrior', presentation: 'feminine' }
const migration = (name) => readFileSync(new URL(`../drizzle/${name}`, import.meta.url), 'utf8')

function setup() {
  const sqlite = new DatabaseSync(':memory:')
  sqlite.exec(migration('0000_balance_versions.sql'))
  sqlite.prepare('INSERT INTO balance_versions VALUES (?, ?, ?, ?, ?, ?)')
    .run(1, 'Revisão anterior', 'dono', '2026-12-04', null, JSON.stringify({ ...balance, schemaVersion: 17 }))
  for (const sql of ['0001_server_progression.sql', '0002_lobby_rooms.sql', '0003_lobby_state.sql', '0004_coop_rewards.sql']) sqlite.exec(migration(sql))
  const db = {
    prepare(sql) {
      const statement = sqlite.prepare(sql)
      const bound = (...args) => {
        const write = () => ({ meta: { changes: Number(statement.run(...args).changes) } })
        return { bind: bound, first: async () => statement.get(...args) ?? null, run: async () => write(), all: async () => ({ results: statement.all(...args) }), write }
      }
      return bound()
    },
    async batch(statements) {
      sqlite.exec('BEGIN IMMEDIATE')
      try {
        const result = statements.map((statement) => statement.write())
        sqlite.exec('COMMIT')
        return result
      } catch (cause) {
        sqlite.exec('ROLLBACK')
        throw cause
      }
    },
  }
  const handle = (body, account = player, caller = origin, query = '') => handleProgression(new Request(url + query, body ? {
    method: 'POST', headers: { Origin: caller, 'Content-Type': 'application/json' }, body: JSON.stringify(body),
  } : {}), account, db)
  const count = () => sqlite.prepare('SELECT COUNT(*) AS count FROM online_command_receipts WHERE player_id = ?').get(player).count
  const saved = (account = player) => sqlite.prepare('SELECT revision, state FROM online_campaigns WHERE player_id = ?').get(account)
  const studio = (path, body) => handleBalanceRequest(new Request(origin + path, body ? {
    method: 'POST', headers: { Origin: origin, 'Content-Type': 'application/json' }, body: JSON.stringify(body),
  } : {}), 'dono', db)
  return { db, sqlite, handle, count, saved, studio }
}

function command(kind, expected, args = {}) {
  return { requestId: crypto.randomUUID(), expected, kind, args }
}

async function play(handle, revision, encounter) {
  const response = await handle(command('start', revision, { encounter }))
  expect(response.status).toBe(200)
  return finishBattle(handle, await response.json())
}

async function finishBattle(handle, state) {
  const attempt = state.campaign.profile.pending.id
  let final
  for (let i = 0; i < 14 && state.campaign.battle; i++) {
    const skills = state.campaign.battle.skills
    const skill = skills.find((entry) => entry.id === 'charge' && !entry.blocked && entry.targets.length) ?? skills.find((entry) => entry.id === 'strike')
    final = command('turn', state.revision, { attempt, skill: skill.id, target: skill.targets[0] })
    const played = await handle(final)
    expect(played.status).toBe(200)
    state = await played.json()
  }
  expect(state.receipt?.outcome.phase).toBe('victory')
  return { state, final, attempt }
}

async function tutorial(handle) {
  const entrance = await handle(command('create', 0, create))
  expect(entrance.status).toBe(201)
  return play(handle, 1, 'ruins')
}

it('isola campanhas por identidade e rejeita valores de saldo, sementes, resultados e campos sem autorização', async () => {
  const { handle, count, sqlite } = setup()
  try {
    const register = command('create', 0, create)
    expect((await handle(register, null)).status).toBe(403)
    expect((await handle(register, player, 'https://vizinho.example')).status).toBe(403)
    expect((await handle(command('create', 0, { ...create, xp: 100 }))).status).toBe(400)
    expect((await handle({ ...register, player: 'outra-conta' })).status).toBe(400)
    expect((await handle(command('create', -1, create))).status).toBe(400)
    expect((await handle(register)).status).toBe(201)
    expect(await (await handle(undefined, 'outra-conta')).json()).toEqual({ revision: 0, campaign: null })
    expect((await handle(command('start', 1, { encounter: 'ruins', seed: 1 }))).status).toBe(400)
    expect((await handle(command('start', 1, { encounter: 'ruins', teamSize: 999 }))).status).toBe(400)
    const open = await handle(command('start', 1, { encounter: 'ruins' }))
    const state = await open.json()
    expect(open.status).toBe(200)
    expect(state.campaign.rules).toBe(balance.revision)
    expect(state.campaign.profile.pending.seed).toBeUndefined()
    expect(state.campaign.battle.seed).toBeUndefined()
    expect((await handle(command('turn', 2, { attempt: 1, skill: 'strike', target: 'crawler', result: 'victory' }))).status).toBe(400)
    expect((await handle(command('turn', 2, { attempt: 1, skill: 'strike', target: 'hero' }))).status).toBe(422)
    expect((await handle(command('craft', 2, { item: 'dawn-brooch', method: 'standard' }))).status).toBe(409)
    expect(count()).toBe(2)
    expect(sqlite.prepare('SELECT label FROM balance_versions WHERE version = 1').get().label).toBe('Revisão anterior')
  } finally { sqlite.close() }
})

it('salva o desequipamento online com revisão esperada sem consumir a peça', async () => {
  const { handle, saved, sqlite } = setup()
  try {
    expect((await handle(command('create', 0, create))).status).toBe(201)
    const state = JSON.parse(saved().state)
    state.profile.completed = ['ruins']
    state.profile.relicary = addRelic(state.profile.relicary, 'ash-mantle')
    sqlite.prepare('UPDATE online_campaigns SET state = ? WHERE player_id = ?').run(JSON.stringify(state), player)
    const equip = await handle(command('equip', 1, { slot: 'mantle', key: 'ash-mantle' }))
    expect(equip.status).toBe(200)
    const remove = command('unequip', 2, { slot: 'mantle', key: 'ash-mantle' })
    const removed = await handle(remove)
    expect(removed.status).toBe(200)
    expect((await (await handle(remove)).json()).replayed).toBe(true)
    const { campaign } = await (await handle()).json()
    expect(campaign.profile.relicary.slots.mantle).toBeUndefined()
    expect(campaign.profile.relicary.relics).toEqual([expect.objectContaining({ id: 'ash-mantle' })])
  } finally { sqlite.close() }
})

it('concede a recompensa calculada na última ação e devolve o mesmo recibo para novas tentativas de envio', async () => {
  const { handle, count, sqlite } = setup()
  try {
    const { state, final, attempt } = await tutorial(handle)
    const rewards = state.campaign.profile
    expect(rewards.gold).toBe(balance.dungeonRewards.encounters.ruins.gold)
    expect(rewards.hero.xp).toBeGreaterThan(0)
    expect(rewards.relicary.relics.map(({ id }) => id)).toContain('dawn-brooch')
    expect(rewards.loot.history[0].context.seed).toBeUndefined()
    const before = count()
    const replay = await (await handle(final)).json()
    expect(replay.replayed).toBe(true)
    expect(replay.receipt).toEqual(state.receipt)
    expect(replay.campaign.profile.gold).toBe(rewards.gold)
    expect((await handle({ ...final, args: { ...final.args, target: 'hero' } })).status).toBe(409)
    expect((await handle(command('turn', state.revision, { attempt, skill: 'strike', target: 'crawler' }))).status).toBe(409)
    expect(count()).toBe(before)
  } finally { sqlite.close() }
})

it('registra fabricação, fortalecimento e materiais junto do saldo e rejeita operações concorrentes', async () => {
  const { handle, count, saved, sqlite } = setup()
  try {
    let { state } = await tutorial(handle)
    for (const [kind, args] of [['equip', { key: 'dawn-brooch' }], ['hire', { troop: 'sentry' }], ['hire', { troop: 'bowman' }]]) {
      const action = await handle(command(kind, state.revision, args))
      expect(action.status).toBe(200)
      state = await action.json()
    }
    state = (await play(handle, state.revision, 'gate')).state
    const current = decodeCampaign(saved().state)
    const recipe = craftingDetails(current.profile, 'dawn-brooch').recipe
    const craft = command('craft', state.revision, { item: 'dawn-brooch', method: 'standard' })
    expect((await handle({ ...craft, args: { ...craft.args, credits: 0 } })).status).toBe(400)
    const other = { ...craft, requestId: crypto.randomUUID() }
    const replies = await Promise.all([handle(craft), handle(other)])
    expect(replies.map(({ status }) => status).sort()).toEqual([200, 409])
    const made = await replies.find(({ ok }) => ok).json()
    expect(made.campaign.profile.gold).toBe(current.profile.gold - recipe.credits)
    expect(made.campaign.profile.relicary.relics.filter(({ id }) => id === 'dawn-brooch')).toHaveLength(2)
    const key = made.campaign.profile.relicary.relics.find(({ key }) => key.startsWith('forge-')).key
    const powered = decodeCampaign(saved().state).profile
    const cost = strengtheningDetails(powered, powered.relicary.relics.find((item) => item.key === key))
    const upgrade = command('strengthen', made.revision, { key })
    expect((await handle({ ...upgrade, args: { ...upgrade.args, chance: 1 } })).status).toBe(400)
    const before = count()
    const both = await Promise.all([handle(upgrade), handle(upgrade)])
    const receipts = await Promise.all(both.map((reply) => reply.json()))
    expect(receipts.map(({ replayed }) => replayed).sort()).toEqual([false, true])
    expect(count()).toBe(before + 1)
    expect(receipts[0].receipt.outcome).toMatchObject({ success: true, rank: 1 })
    expect(receipts[0].campaign.profile.gold).toBe(powered.gold - cost.credits)

    const snapshot = saved()
    const prepared = JSON.parse(snapshot.state)
    const material = 'material-1-essence'
    prepared.profile.relicary = addStock(prepared.profile.relicary, { [material]: 3 })
    sqlite.prepare('UPDATE online_campaigns SET state = ? WHERE player_id = ?').run(JSON.stringify(prepared), player)
    const convert = command('material', snapshot.revision, { item: material, action: 'convert' })
    const conversion = await (await handle(convert)).json()
    expect(conversion.campaign.profile.relicary.stock[material]).toBeUndefined()
    expect(conversion.campaign.profile.relicary.stock.energy).toBe(1)
    expect(conversion.campaign.profile.gold).toBe(prepared.profile.gold - balance.economy.workshopFees.convertMaterial)
    expect((await handle(command('material', conversion.revision, { item: material, action: 'convert' }))).status).toBe(422)
    expect((await (await handle(convert)).json()).campaign.profile.relicary.stock.energy).toBe(1)
  } finally { sqlite.close() }
})

it('protege uma tentativa de uma revisão antiga sem descartar a campanha ou conceder a recompensa', async () => {
  const { handle, saved, count, sqlite } = setup()
  try {
    expect((await handle(command('create', 0, create))).status).toBe(201)
    const open = await (await handle(command('start', 1, { encounter: 'ruins' }))).json()
    const stored = JSON.parse(saved().state)
    sqlite.prepare('UPDATE online_campaigns SET state = ? WHERE player_id = ?').run(JSON.stringify({ ...stored, rules: '17.0.0' }), player)
    const attempt = open.campaign.profile.pending.id
    const blocked = await handle(command('turn', 2, { attempt, skill: 'strike', target: 'crawler' }))
    expect(blocked.status).toBe(409)
    expect(count()).toBe(2)
    const abandoned = await (await handle(command('abandon', 2, { attempt }))).json()
    expect(abandoned.campaign.profile.pending).toBeNull()
    expect(abandoned.campaign.profile.gold).toBe(0)
    expect(abandoned.campaign.profile.hero.xp).toBe(0)
    expect(abandoned.campaign.rules).toBe(balance.revision)
  } finally { sqlite.close() }
})

it('usa a revisão do Studio e mantém duas batalhas consistentes após publicação e restauração', async () => {
  const { handle, saved, studio, sqlite } = setup()
  const secondPlayer = (body) => handle(body, 'segunda-conta')
  const publish = async (expected, hp, gold, xp) => {
    const config = structuredClone(balance)
    config.character.classes.warrior.hp = hp
    config.dungeonRewards.encounters.ruins.gold = gold
    config.experience.hero.baseXp = xp
    const response = await studio(adminBalancePath, { action: 'publish', expected, label: 'Revisão de teste', config })
    expect(response.status).toBe(201)
    const payload = await response.json()
    expect((await (await studio(activeBalancePath)).json()).config).toEqual(payload.active.config)
    return payload.active
  }
  const enter = async (dispatch) => {
    const entrance = await dispatch(command('create', 0, create))
    expect(entrance.status).toBe(201)
    const battle = await dispatch(command('start', 1, { encounter: 'ruins' }))
    expect(battle.status).toBe(200)
    return battle.json()
  }
  try {
    const first = await publish(0, 180, 76, 200)
    const openA = await enter(handle)
    const second = await publish(first.version, 260, 92, 400)
    const [openB, resumedA] = await Promise.all([enter(secondPlayer), handle().then((reply) => reply.json())])
    expect(resumedA.campaign).toEqual(openA.campaign)
    for (const [open, revision, account] of [[openA, first, player], [openB, second, 'segunda-conta']]) {
      const raw = JSON.parse(saved(account).state)
      const localUnits = withBalance(revision.config, () => {
        const current = decodeCampaign(raw).profile
        return startBattle(current).units.map(({ id, hp, maxHp }) => ({ id, hp, maxHp }))
      })
      expect(open.campaign.rules).toBe(revision.config.revision)
      expect(open.campaign.battle.units.map(({ id, hp, maxHp }) => ({ id, hp, maxHp }))).toEqual(localUnits)
    }

    const restored = await studio(adminBalancePath, { action: 'restore', expected: second.version, source: first.version, label: 'Restauração' })
    expect(restored.status).toBe(201)
    const { active } = await restored.json()
    const [endA, endB] = await Promise.all([finishBattle(handle, openA), finishBattle(secondPlayer, openB)])
    for (const [completed, revision] of [[endA, first], [endB, second]]) {
      expect(completed.state.campaign.profile.gold).toBe(revision.config.dungeonRewards.encounters.ruins.gold)
      expect(completed.state.campaign.profile.loot.history[0].revision).toBe(revision.config.revision)
    }
    const resumed = await (await secondPlayer()).json()
    expect(resumed.campaign.rules).toBe(active.config.revision)
    expect(resumed.campaign.profile.hero.xp).toBe(Math.floor(endB.state.campaign.profile.hero.xp / 2))
    expect(resumed.campaign.profile.gold).toBe(endB.state.campaign.profile.gold)
    const replay = await (await secondPlayer(endB.final)).json()
    expect(replay.replayed).toBe(true)
    expect(replay.receipt).toEqual(endB.state.receipt)
    expect(balance).toBe(bundledBalance)
  } finally { sqlite.close() }
})

it('retoma uma batalha online da configuração de fábrica anterior à calibragem', async () => {
  const { handle, saved, sqlite } = setup()
  try {
    expect((await handle(command('create', 0, create))).status).toBe(201)
    const open = await (await handle(command('start', 1, { encounter: 'ruins' }))).json()
    const { state } = saved()
    sqlite.prepare('UPDATE online_campaigns SET state = ? WHERE player_id = ?')
      .run(JSON.stringify({ ...JSON.parse(state), rules: legacyBalance.revision }), player)
    const resumed = await (await handle()).json()
    expect(resumed.campaign.rules).toBe(legacyBalance.revision)
    expect(resumed.campaign.battle).toEqual(open.campaign.battle)
    const finished = await finishBattle(handle, resumed)
    expect(finished.state.campaign.profile.loot.history[0].revision).toBe(legacyBalance.revision)
    expect((await (await handle()).json()).campaign.rules).toBe(bundledBalance.revision)
  } finally { sqlite.close() }
})

it('reverte campanha e recibo juntos quando uma gravação falha e permite reenviar o comando', async () => {
  const { handle, saved, count, sqlite } = setup()
  try {
    expect((await handle(command('create', 0, create))).status).toBe(201)
    const before = saved()
    const start = command('start', 1, { encounter: 'ruins' })
    sqlite.exec("CREATE TRIGGER interrupt_write BEFORE UPDATE ON online_campaigns BEGIN SELECT RAISE(ABORT, 'Falha de gravação de teste'); END;")
    expect((await handle(start)).status).toBe(503)
    expect(saved()).toEqual(before)
    expect(count()).toBe(1)
    sqlite.exec('DROP TRIGGER interrupt_write')
    expect((await handle(start)).status).toBe(200)
    expect(count()).toBe(2)
  } finally { sqlite.close() }
})

it('persiste vitória do Ninho para cada participante, mesmo depois que a sala fecha, e resgata uma vez', async () => {
  const { handle, sqlite, db } = setup()
  const initial = await tutorial(handle)
  let now = Date.now()
  const send = async (action, index, fields = {}) => {
    const account = index === 1 ? player : 'aliado-de-teste'
    const response = await handleLobby(new Request(origin + '/api/lobby', {
      method: 'POST', headers: { Origin: origin, 'Content-Type': 'application/json' },
      body: JSON.stringify({ action, token: String(index).repeat(32),
        hero: { name: `Aliado ${index}`, classId: 'archer', presentation: 'feminine', level: 2 }, ...fields }),
    }), account, db, () => now)
    const json = await response.json()
    expect(response.status, json.error).toBe(200)
    expect(JSON.stringify(json)).not.toContain('aliado-de-teste')
    return json
  }
  const { room } = await send('create', 1)
  await send('join', 2, { room })
  let selection = await send('select', 1, { room, selection: { mission: 'nest', difficulty: 'normal' } })
  const { version } = selection.activity
  await send('ready', 1, { room, ready: true, version })
  await send('ready', 2, { room, ready: true, version })
  selection = await send('launch', 1, { room, version })
  const run = selection.activity.run.id
  const claim = { requestId: `coop-${run}`, expected: initial.state.revision, kind: 'coop-reward', args: { run } }
  expect((await handle(claim)).status).toBe(403)
  now += 2500
  const round = async (first, second) => {
    const { round, party } = selection.activity.run.boss
    for (const [offset, move] of [first, second].entries()) {
      if (party[offset].hp) selection = await send('fight', offset + 1, { room, run, round, move })
    }
  }
  await round('unseal', 'attack')
  expect(selection.activity.run.boss.shield).toBe(true)
  expect(selection.activity.run.boss.last.damage).toBe(0)
  await round('unseal', 'unseal')
  expect(selection.activity.run.boss.shield).toBe(false)
  for (let index = 0; index < 6 && selection.activity.phase === 'active'; index++) await round('attack', 'attack')
  expect(selection.activity.phase).toBe('complete')
  await send('leave', 2, { room })
  await send('leave', 1, { room })

  const rewards = async (account) => (await (await handle(undefined, account, origin, '?section=rewards')).json()).rewards
  expect(await rewards(player)).toMatchObject([{ run, mission: 'nest', difficulty: 'normal' }])
  expect(await rewards('aliado-de-teste')).toMatchObject([{ run }])
  expect(await rewards('intruso')).toEqual([])
  const responses = await Promise.all([handle(claim), handle(claim)]).then((results) => Promise.all(results.map((entry) => entry.json())))
  expect(responses.map(({ replayed }) => replayed).sort()).toEqual([false, true])
  expect(responses[0].receipt.outcome.xp).toBeGreaterThan(0)
  expect(responses[0].receipt.outcome.awards).toEqual(expect.arrayContaining([expect.objectContaining({ item: 'ash' })]))
  expect(await rewards(player)).toEqual([])
  expect(await rewards('aliado-de-teste')).toHaveLength(1)
  const replay = await (await handle({ ...claim, expected: claim.expected + 1 })).json()
  expect(replay.replayed).toBe(true)
  expect((await handle({ ...claim, expected: 0 }, 'intruso')).status).toBe(403)
  expect((await handle({ ...claim, requestId: crypto.randomUUID() })).status).toBe(400)
  expect(sqlite.prepare("SELECT count(*) AS total FROM online_command_receipts WHERE request_id LIKE 'coop-%'").get().total).toBe(1)
})

it('mede esforço, gastos, cota e capacidade com ações da campanha e exclui intervalos longos', () => {
  const item = 'dawn-brooch'
  const base = Date.now()
  const row = (seconds, data) => ({ at: base + seconds * 1000, outcome: JSON.stringify(data) })
  const activity = (creditDelta, acquired = [], focus) => ({ creditDelta, acquired, focus })
  const report = campaignReport([
    row(0, { kind: 'create' }),
    row(60, { kind: 'track-item', activity: activity(0, [], item) }),
    row(180, { kind: 'turn', phase: 'victory', activity: activity(35), dailyLoss: 5, capacityLoss: 10 }),
    row(1000, { kind: 'craft', activity: activity(-15) }),
    row(1060, { kind: 'commission', activity: activity(-20, [item]) }),
    row(1120, { kind: 'turn', phase: 'victory', activity: activity(20) }),
  ])
  expect(report).toEqual({ playedMs: 300_000, earned: 55, spent: 35, treasuryLoss: 10, dailyLoss: 5, wins: 2,
    focus: { item, startedAt: base + 60_000, activeMs: 180_000, obtained: true }, opening: { gateDefeats: 0 } })
})

it('disponibiliza o estado visual da batalha sem expor sementes', async () => {
  const { handle } = setup()
  await handle(command('create', 0, create))
  const started = await (await handle(command('start', 1, { encounter: 'ruins' }))).json()
  expect(started.campaign.battle.display).toMatchObject({ attempt: { encounter: 'ruins' }, phase: 'player' })
  expect(started.campaign.battle.display).not.toHaveProperty('seed')
  expect(started.campaign.battle.display.attempt).not.toHaveProperty('seed')
  const { state } = await finishBattle(handle, started)
  expect(state.receipt.outcome.finalBattle).toMatchObject({ phase: 'victory' })
  expect(state.receipt.outcome.finalBattle.attempt).not.toHaveProperty('seed')
})


it('mede os marcos da primeira operação e só conta derrotas até vencer o Bloqueio', async () => {
  const { handle } = setup()
  const station = await tutorial(handle)
  const brooch = station.state.campaign.profile.relicary.relics.find(({ id }) => id === 'dawn-brooch')
  const equip = await handle(command('equip', station.state.revision, { key: brooch.key }))
  expect(equip.status).toBe(200)
  expect((await equip.json()).receipt.outcome.starterEquipped).toBe(true)
  const response = await handle(undefined, player, origin, '?section=report')
  expect(response.status).toBe(200)
  expect((await response.json()).opening).toMatchObject({ firstTurnMs: expect.any(Number), stationMs: expect.any(Number),
    equippedMs: expect.any(Number), gateDefeats: 0 })

  const activity = { creditDelta: 0, acquired: [] }
  const row = (at, encounter, phase) => ({ at, outcome: JSON.stringify({ kind: 'turn', encounter, phase, activity }) })
  const report = campaignReport([
    { at: 0, outcome: '{"kind":"create"}' },
    row(20_000, 'ruins', 'victory'), row(40_000, 'gate', 'defeat'),
    row(900_000, 'gate', 'defeat'), row(960_000, 'gate', 'victory'), row(970_000, 'gate', 'defeat'),
  ])
  expect(report.opening).toEqual({ firstTurnMs: 20_000, stationMs: 20_000, gateDefeats: 2, gateMs: 100_000 })
})

it('calcula e registra o resgate do Posto na campanha autenticada', async () => {
  const { handle } = setup()
  const { state: station } = await tutorial(handle)
  const badge = station.campaign.profile.relicary.relics.find(({ id }) => id === 'dawn-brooch')
  const prepared = await (await handle(command('equip', station.revision, { key: badge.key }))).json()
  const { state: gate } = await play(handle, prepared.revision, 'gate')
  const request = await handle(command('start', gate.revision, { encounter: 'watch', evacuation: true }))
  expect(request.status).toBe(200)
  const opening = await request.json()
  expect(opening.campaign.battle.display.evacuation).toBe('holding')
  const attempt = opening.campaign.profile.pending.id
  const shield = await handle(command('turn', opening.revision, { attempt, skill: 'wall', target: 'evacuee' }))
  expect(shield.status).toBe(200)
  const { state, final } = await finishBattle(handle, await shield.json())
  expect(state.receipt.outcome.finalBattle.evacuation).toBe('rescued')
  expect(state.campaign.profile.campaign.zones.watch.rescued).toBe(true)
  expect(state.campaign.profile.loot.history[0].awards).toContainEqual({
    kind: 'stock', item: 'pin-life', amount: 1, source: 'mission:quarantine-rescue',
  })
  const replay = await (await handle(final)).json()
  expect(replay.replayed).toBe(true)
  expect(replay.campaign.profile.relicary.stock['pin-life']).toBe(state.campaign.profile.relicary.stock['pin-life'])
})

it('bloqueia a sintonia antecipada e registra as duas frequências no servidor', async () => {
  const { handle } = setup()
  const { state: station } = await tutorial(handle)
  const badge = station.campaign.profile.relicary.relics.find(({ id }) => id === 'dawn-brooch')
  const equipped = await (await handle(command('equip', station.revision, { key: badge.key }))).json()
  const { state: gate } = await play(handle, equipped.revision, 'gate')
  const { state: watch } = await play(handle, gate.revision, 'watch')
  const response = await handle(command('start', watch.revision, { encounter: 'hollow', signal: true }))
  expect(response.status).toBe(200)
  let state = await response.json()
  const attempt = state.campaign.profile.pending.id
  expect(state.campaign.profile.pending.signal).toBe(true)
  expect((await handle(command('turn', state.revision, { attempt, skill: 'tune-radio', target: 'hero' }))).status).toBe(422)
  let sent
  for (let turn = 0; state.campaign.battle && turn < 24; turn++) {
    const { display, skills } = state.campaign.battle
    const enabled = (id) => skills.find((entry) => entry.id === id && !entry.blocked && entry.targets.length)
    const skill = (display.dungeonPulseRound === display.round && enabled('ash-bastion'))
      || enabled('tune-radio') || enabled('charge') || enabled('strike')
    sent = command('turn', state.revision, { attempt, skill: skill.id, target: skill.targets[0] })
    const next = await handle(sent)
    expect(next.status).toBe(200)
    state = await next.json()
  }
  expect(state.receipt.outcome.phase).toBe('victory')
  expect(state.campaign.profile.campaign.zones.hollow.signalRestored).toBe(true)
  expect(state.campaign.profile.loot.history[0].awards).toContainEqual({
    kind: 'stock', item: 'pin-resist', amount: 1, source: 'mission:tunnel-signal',
  })
  const replay = await (await handle(sent)).json()
  expect(replay.replayed).toBe(true)
  expect(replay.campaign.profile.relicary.stock['pin-resist']).toBe(state.campaign.profile.relicary.stock['pin-resist'])
})

it('resolve a sobrecarga na campanha da conta e entrega o bônus uma vez', async () => {
  const { handle } = setup()
  let { state } = await tutorial(handle)
  for (const encounter of ['gate', 'watch', 'hollow']) {
    const wanted = encounter === 'gate' ? 'dawn-brooch' : encounter === 'hollow' ? 'veil-edge' : undefined
    if (wanted) {
      const gear = state.campaign.profile.relicary.relics.find(({ id }) => id === wanted)
      const equipped = await handle(command('equip', state.revision, { key: gear.key }))
      expect(equipped.status).toBe(200)
      state = await equipped.json()
    }
    state = (await play(handle, state.revision, encounter)).state
  }
  const entered = await handle(command('start', state.revision, { encounter: 'core', isolation: true }))
  expect(entered.status).toBe(200)
  state = await entered.json()
  expect(state.campaign.profile.pending.isolation).toBe(true)
  const attempt = state.campaign.profile.pending.id
  let sawOverload = false
  let final
  for (let turn = 0; state.campaign.battle && turn < 24; turn++) {
    const { display, skills } = state.campaign.battle
    if (display.isolation.phase === 'overload') sawOverload = true
    const skill = skills.find(({ id, blocked }) => id === 'charge' && !blocked) ?? skills.find(({ id }) => id === 'strike')
    const target = skill.targets.find((id) => id.startsWith('relay-')) ?? skill.targets[0]
    final = command('turn', state.revision, { attempt, skill: skill.id, target })
    const response = await handle(final)
    expect(response.status).toBe(200)
    state = await response.json()
  }
  expect(sawOverload).toBe(true)
  expect(state.receipt.outcome.phase).toBe('victory')
  expect(state.campaign.profile.campaign.zones.core.isolated).toBe(true)
  expect(state.campaign.profile.loot.history[0].awards).toContainEqual({
    kind: 'stock', item: 'refinement-stone', amount: 1, source: 'mission:substation-isolation',
  })
  expect((await (await handle(final)).json()).replayed).toBe(true)
  expect((await handle(command('start', state.revision, { encounter: 'core', isolation: true }))).status).toBe(422)
})

it('valida a comporta na campanha da conta e só entrega o bônus uma vez', async () => {
  const { handle } = setup()
  let { state } = await tutorial(handle)
  for (const encounter of ['gate', 'watch', 'hollow', 'core']) {
    const wanted = { gate: 'dawn-brooch', hollow: 'veil-edge', core: 'ash-mantle' }[encounter]
    if (wanted) {
      const gear = state.campaign.profile.relicary.relics.find(({ id }) => id === wanted)
      const equipped = await handle(command('equip', state.revision, { key: gear.key }))
      expect(equipped.status).toBe(200)
      state = await equipped.json()
    }
    state = (await play(handle, state.revision, encounter)).state
  }

  const entered = await handle(command('start', state.revision, { encounter: 'drowned', floodgate: true }))
  expect(entered.status).toBe(200)
  state = await entered.json()
  const { id: attempt, floodgate } = state.campaign.profile.pending
  expect(floodgate).toBe(true)
  const open = () => command('turn', state.revision, { attempt, skill: 'open-floodgate', target: 'hero' })
  expect((await handle(open())).status).toBe(422)

  let diverted = false
  let final
  for (let turn = 0; state.campaign.battle && turn < 26; turn++) {
    const { skills } = state.campaign.battle
    const ready = (id) => skills.find((skill) => skill.id === id && !skill.blocked && skill.targets.length)
    const skill = ready('open-floodgate') ?? ready('charge') ?? ready('strike')
    final = command('turn', state.revision, { attempt, skill: skill.id, target: skill.targets[0] })
    const response = await handle(final)
    expect(response.status).toBe(200)
    state = await response.json()
    if (skill.id === 'open-floodgate') {
      diverted = true
      expect(state.campaign.battle.display.flood.gateOpened).toBe(true)
      expect((await handle(open())).status).toBe(422)
    }
  }
  expect(diverted).toBe(true)
  expect(state.receipt.outcome.phase).toBe('victory')
  expect(state.campaign.profile.campaign.zones.drowned.drained).toBe(true)
  expect(state.campaign.profile.loot.history[0].awards).toContainEqual({
    kind: 'stock', item: 'pin-guard', amount: 1, source: 'mission:gallery-floodgate',
  })
  const replay = await (await handle(final)).json()
  expect(replay.replayed).toBe(true)
  expect(replay.campaign.profile.relicary.stock['pin-guard']).toBe(state.campaign.profile.relicary.stock['pin-guard'])
})

it('resolve a cobertura da Cisterna no servidor e reaproveita o recibo da recompensa', async () => {
  const { handle, sqlite } = setup()
  try {
    let { state } = await tutorial(handle)
    for (const encounter of ['gate', 'watch', 'hollow', 'core', 'drowned']) {
      const wanted = { gate: 'dawn-brooch', hollow: 'veil-edge', core: 'ash-mantle' }[encounter]
      if (wanted) {
        const gear = state.campaign.profile.relicary.relics.find(({ id }) => id === wanted)
        const equipped = await handle(command('equip', state.revision, { key: gear.key }))
        expect(equipped.status).toBe(200)
        state = await equipped.json()
      }
      state = (await play(handle, state.revision, encounter)).state
    }
    const entered = await handle(command('start', state.revision, { encounter: 'mothvault', cisternCover: true }))
    expect(entered.status).toBe(200)
    state = await entered.json()
    const { id: attempt, cisternCover } = state.campaign.profile.pending
    expect(cisternCover).toBe(true)
    const cover = () => command('turn', state.revision, { attempt, skill: 'cover-ally', target: 'hero' })
    expect((await handle(cover())).status).toBe(422)

    let protectedAlly = false
    let final
    for (let turn = 0; state.campaign.battle && turn < 26; turn++) {
      const { skills, display } = state.campaign.battle
      const ready = (id) => skills.find((skill) => skill.id === id && !skill.blocked && skill.targets.length)
      const selected = (!protectedAlly && ready('cover-ally')) || ready('charge') || ready('strike')
      final = command('turn', state.revision, { attempt, skill: selected.id, target: selected.targets[0] })
      if (selected.id === 'cover-ally') {
        expect(display.cistern.mark).toBe('hero')
        expect((await handle(command('turn', state.revision, { attempt, skill: 'cover-ally', target: 'nucleus' }))).status).toBe(422)
      }
      const response = await handle(final)
      expect(response.status).toBe(200)
      state = await response.json()
      protectedAlly ||= !!state.campaign.battle?.display.cistern?.protected
    }
    expect(protectedAlly).toBe(true)
    expect(state.receipt.outcome.phase).toBe('victory')
    expect(state.campaign.profile.campaign.zones.mothvault.covered).toBe(true)
    expect(state.campaign.profile.loot.history[0].awards).toContainEqual({
      kind: 'stock', item: 'pin-aim', amount: 1, source: 'mission:cistern-cover',
    })
    const replay = await (await handle(final)).json()
    expect(replay.replayed).toBe(true)
    expect(replay.campaign.profile.relicary.stock['pin-aim']).toBe(state.campaign.profile.relicary.stock['pin-aim'])
    expect((await handle(command('start', state.revision, { encounter: 'mothvault', cisternCover: true }))).status).toBe(422)
  } finally { sqlite.close() }
})

it('calcula o salto da Cobertura e a recompensa de esquiva na campanha da conta', async () => {
  const { handle, sqlite } = setup()
  try {
    let { state } = await tutorial(handle)
    for (const encounter of ['gate', 'watch', 'hollow', 'core', 'drowned', 'mothvault']) {
      const wanted = { gate: 'dawn-brooch', hollow: 'veil-edge', core: 'ash-mantle' }[encounter]
      if (wanted) {
        const gear = state.campaign.profile.relicary.relics.find(({ id }) => id === wanted)
        const response = await handle(command('equip', state.revision, { key: gear.key }))
        expect(response.status).toBe(200)
        state = await response.json()
      }
      state = (await play(handle, state.revision, encounter)).state
    }
    const entered = await handle(command('start', state.revision, { encounter: 'frostpath', frostAmbush: true }))
    expect(entered.status).toBe(200)
    state = await entered.json()
    const { id: attempt, frostAmbush } = state.campaign.profile.pending
    expect(frostAmbush).toBe(true)
    const reposition = (target) => command('turn', state.revision, { attempt, skill: 'reposition', target })
    expect((await handle(reposition('hero'))).status).toBe(422)

    let dodged = false
    let final
    for (let turn = 0; state.campaign.battle && turn < 26; turn++) {
      const { skills, display } = state.campaign.battle
      const ready = (id) => skills.find((skill) => skill.id === id && !skill.blocked && skill.targets.length)
      if (!dodged && ready('reposition')) {
        expect(display.ambush.slot).toBe(1)
        expect((await handle(reposition('nucleus'))).status).toBe(422)
        final = reposition('hero')
      } else {
        const attack = ready('charge') ?? ready('strike')
        final = command('turn', state.revision, { attempt, skill: attack.id, target: attack.targets[0] })
      }
      const response = await handle(final)
      expect(response.status).toBe(200)
      state = await response.json()
      if (final.args.skill === 'reposition') {
        expect(state.campaign.battle.display.ambush.dodged).toBe(true)
        expect(state.campaign.battle.units.find(({ id }) => id === 'hero').slot).toBe(4)
        dodged = true
      }
    }
    expect(dodged).toBe(true)
    expect(state.receipt.outcome.phase).toBe('victory')
    expect(state.campaign.profile.campaign.zones.frostpath.dodged).toBe(true)
    expect(state.campaign.profile.loot.history[0].awards).toContainEqual({
      kind: 'stock', item: 'pin-power', amount: 1, source: 'mission:frost-ambush',
    })
    const replay = await (await handle(final)).json()
    expect(replay.replayed).toBe(true)
    expect(replay.campaign.profile.relicary.stock['pin-power']).toBe(state.campaign.profile.relicary.stock['pin-power'])
    expect((await handle(command('start', state.revision, { encounter: 'frostpath', frostAmbush: true }))).status).toBe(422)
  } finally { sqlite.close() }
})

it('persiste a formação da conta e posiciona o vínculo na próxima vaga livre', async () => {
  const { handle, sqlite } = setup()
  try {
    let { state } = await tutorial(handle)
    for (const [kind, args] of [['hire', { troop: 'sentry' }], ['hire', { troop: 'bowman' }], ['bind-curse', { curse: 'bound-cinder' }]]) {
      const response = await handle(command(kind, state.revision, args))
      expect(response.status).toBe(200)
      state = await response.json()
    }
    for (const slot of [0, 1]) {
      const occupied = await handle(command('move', state.revision, { troop: 'bowman', slot }))
      expect(occupied.status).toBe(422)
    }
    const move = command('move', state.revision, { troop: 'bowman', slot: 3 })
    const moved = await handle(move)
    expect(moved.status).toBe(200)
    state = await moved.json()
    expect(state.campaign.profile.recruits.find(({ id }) => id === 'bowman').slot).toBe(3)
    expect((await (await handle(move)).json()).replayed).toBe(true)
    const started = await handle(command('start', state.revision, { encounter: 'gate' }))
    expect(started.status).toBe(200)
    const { campaign } = await started.json()
    const allies = campaign.battle.units.filter(({ team }) => team === 'allies').map(({ id, slot }) => [id, slot])
    expect(allies).toEqual([['hero', 1], ['sentry', 0], ['bowman', 3], ['bound-curse', 4]])
  } finally { sqlite.close() }
})
