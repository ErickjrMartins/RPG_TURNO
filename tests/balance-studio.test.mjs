import { readFileSync } from 'node:fs'
import { DatabaseSync } from 'node:sqlite'
import { expect, it } from 'vitest'
import { bundledBalance } from '../src/content/balance/runtime.ts'
import { activeBalancePath, adminBalancePath, handleBalanceRequest } from '../src/studio/api.ts'
import { runSimulations } from '../src/studio/simulations.ts'
import { levelFor, rebaseXp, xpThresholds, xpAtLevel } from '../src/domain/experience.ts'
import hostedWorker from '../server/sites-worker.mjs'

function database() {
  const sqlite = new DatabaseSync(':memory:')
  sqlite.exec(readFileSync(new URL('../drizzle/0000_balance_versions.sql', import.meta.url), 'utf8'))
  return { close: () => sqlite.close(), prepare(sql) {
    const stmt = sqlite.prepare(sql)
    const bind = (...args) => ({ bind, first: async () => stmt.get(...args) ?? null,
      all: async () => ({ results: stmt.all(...args) }), run: async () => ({ meta: { changes: Number(stmt.run(...args).changes) } }) })
    return bind()
  } }
}

it('exige permissão e origem válida, impede publicar um rascunho desatualizado e restaura sem apagar o histórico', async () => {
  const db = database()
  const origin = 'https://aurora.example'
  const fetch = (path = adminBalancePath, actor = 'dono', payload, sentOrigin = origin) => handleBalanceRequest(new Request(origin + path, payload ? {
    method: 'POST', headers: { Origin: sentOrigin, 'Content-Type': 'application/json' }, body: JSON.stringify(payload),
  } : {}), actor, db)
  try {
    expect((await fetch(adminBalancePath, null)).status).toBe(403)
    const restricted = await fetch(`${adminBalancePath}/access`, null)
    expect(await restricted.json()).toEqual({ allowed: false })
    const draft = structuredClone(bundledBalance)
    draft.experience.hero.baseXp = 125
    draft.enemies.bossStats.gate.hp = 1.5
    const publish = { action: 'publish', expected: 0, label: 'Ajuste', config: draft }
    expect((await fetch(adminBalancePath, null, publish)).status).toBe(403)
    expect((await fetch(adminBalancePath, 'dono', publish, 'https://outro.example')).status).toBe(403)
    const invalid = structuredClone(draft)
    invalid.experience.magePoints.perLevel = 0
    expect((await fetch(adminBalancePath, 'dono', { ...publish, config: invalid })).status).toBe(400)
    const results = await Promise.all([fetch(adminBalancePath, 'dono', publish), fetch(adminBalancePath, 'dono', publish)])
    expect(results.map(({ status }) => status).sort()).toEqual([201, 409])
    const active = await (await fetch(activeBalancePath, null)).json()
    expect(active.config).toMatchObject({ revision: '18.0.1', experience: { hero: { baseXp: 125 } } })
    const restored = await fetch(adminBalancePath, 'dono', { action: 'restore', expected: 1, source: 0, label: 'Restaurada' })
    expect(restored.status).toBe(201)
    const listing = await (await fetch()).json()
    expect(listing.active).toMatchObject({ version: 2, restored_from: 0, config: { revision: '18.0.2', experience: { hero: { baseXp: 100 } } } })
    expect(listing.versions.map(({ version }) => version)).toEqual([2, 1, 0])
    expect((await (await fetch(`${adminBalancePath}?version=1`)).json()).version.config.enemies.bossStats.gate.hp).toBe(1.5)
  } finally {
    db.close()
  }
})

it('simula a curva, PvE, equipamento, economia, fortalecimento e insumos pelas fórmulas do jogo', () => {
  const tables = runSimulations({ classId: 'warrior', level: 10, targetLevel: 22, tier: 2, difficulty: 'normal', itemA: 'tier-2-weapon',
    itemB: 'tier-3-weapon', rarity: 'Raro', rank: 4, misses: 5, method: 'standard', minutes: 4, wins: 10, spend: 10 })
  expect(tables).toHaveLength(8)
  expect(tables[0].rows.at(-1)[0]).toBe(22)
  expect(tables[1].rows[1].at(-1)).toBe('Requisito pendente')
  expect(tables[2].rows).toHaveLength(15)
  expect(tables[3].note).toContain('proteção ativa')
  expect(tables[5].rows.length).toBeGreaterThan(0)
  expect(tables[6].rows[0][5]).toBeGreaterThan(0)
  expect(tables[7].rows[0].slice(0, 2)).toEqual([10, 40])
  expect(tables[7].rows[0].at(-1)).toBe(23)
})

it('traduz XP gravado sob outra curva e preserva nível e proporção', () => {
  const thresholds = xpThresholds()
  const old = thresholds.map((value) => value * 2)
  const xp = (xpAtLevel(9) + xpAtLevel(10)) * 2
  const sample = Math.floor(xp / 2)
  const rebased = rebaseXp(sample, old)
  expect(levelFor(rebased)).toBe(levelFor(sample / 2))
  expect(rebased).toBe(Math.floor(sample / 2))
  expect(rebaseXp(old.at(-1), old)).toBe(thresholds.at(-1))
})

it('usa a identidade do Sites e mantém a configuração ativa acessível ao jogo', async () => {
  const DB = database()
  const env = { DB, AURORA_BALANCE_ADMIN_EMAIL: 'admin@example.org' }
  const access = async (headers) => (await hostedWorker.fetch(new Request(`https://aurora.example${adminBalancePath}/access`, { headers }), env)).json()
  try {
    expect(await access({ 'oai-authenticated-user-email': 'admin@example.org' })).toEqual({ allowed: false })
    expect(await access({ 'oai-authenticated-user-id': 'leitor', 'oai-authenticated-user-email': 'jogador@example.org' })).toEqual({ allowed: false })
    expect(await access({ 'oai-authenticated-user-id': 'admin', 'oai-authenticated-user-email': 'Admin@example.org' })).toEqual({ allowed: true })
    const active = await hostedWorker.fetch(new Request(`https://aurora.example${activeBalancePath}`), env)
    expect((await active.json()).config.revision).toBe(bundledBalance.revision)
  } finally {
    DB.close()
  }
})
