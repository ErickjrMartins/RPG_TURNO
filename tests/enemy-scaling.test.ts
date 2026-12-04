import { expect, it } from 'vitest'
import { balance } from '../src/content/balance'
import { bosses } from '../src/content/bosses'
import type { EncounterId } from '../src/content/adventure'
import { advanceBattle, bossPhaseIndex, playerAction, startBattle, type Battle } from '../src/domain/battle'
import { encounterBoss, encounterScale } from '../src/domain/enemy-scaling'
import { xpAtLevel } from '../src/domain/experience'
import { battleLootTables } from '../src/domain/loot'
import { newProfile, type Attempt } from '../src/domain/profile'
import { bossHudState } from '../src/ui/boss-hud'
import { enemyPreview } from '../src/ui/enemy-preview'

function fight(encounter: EncounterId, level: number, options: Partial<Attempt> = {}) {
  const profile = newProfile('Iara', 'warrior', 'feminine')
  return startBattle({ ...profile, hero: { ...profile.hero, xp: xpAtLevel(level) }, pending: { encounter, id: 1, seed: 1, ...options } })
}

function spawnBoss(battle: Battle) {
  const units = battle.units.map((unit) => unit.team === 'enemies' ? { ...unit, hp: 0 } : unit)
  return advanceBattle({ ...battle, units, phase: 'resolution' }).state
}

it('mantém inimigos e saque ligados ao nível fixo da missão escolhida', () => {
  const enemies = (battle: Battle) => battle.units.filter((unit) => unit.team === 'enemies')
  for (const encounter of ['ruins', 'gate', 'watch', 'observatory'] as const) {
    expect(enemies(fight(encounter, 30))).toEqual(enemies(fight(encounter, 90)))
  }
  const normal = fight('observatory', 10)
  const challenge = fight('observatory', 10, { challenge: true })
  expect(enemies(challenge)[0]?.power).toBeGreaterThan(enemies(normal)[0]!.power)
  const tier = { challenge: true as const, tier: 2 }
  const first = fight('observatory', 10, tier)
  expect(enemies(first).map(({ level }) => level)).toEqual([9, 9, 10])
  expect(enemies(first)).toEqual(enemies(fight('observatory', 90, tier)))
  expect(enemies(fight('observatory', 90, { ...tier, tier: 10 }))[0]?.maxHp).toBeGreaterThan(enemies(first)[0]!.maxHp)
  const tables = battleLootTables(first.attempt)
  expect(tables.find(({ id }) => id === 'boss:spire-sentinel')).toMatchObject({ level: 10, rows: balance.loot.tables.bosses['spire-sentinel'] })
  expect(tables.find(({ id }) => id === 'boss:observatory')).toMatchObject({ level: 10, rows: balance.loot.tables.bosses.observatory })
})

it('permite vencer encontros antigos mais cedo com os mesmos inimigos', () => {
  const rookie = fight('ruins', 1)
  const veteran = fight('ruins', 30)
  const hit = (battle: Battle) => playerAction(battle, 'strike', 'crawler').events.find(({ kind }) => kind === 'damage')?.amount
  expect(hit(veteran)).toBeGreaterThan(hit(rookie)!)
  expect(veteran.units.find(({ id }) => id === 'crawler')).toEqual(rookie.units.find(({ id }) => id === 'crawler'))
})

it('dimensiona o Ninho pela equipe e preserva a barreira do chefe especial', () => {
  const duo = fight('nest', 9, { teamSize: 2 })
  const group = fight('nest', 9, { teamSize: 4 })
  expect(group.units.filter(({ id }) => id.startsWith('local-'))).toHaveLength(3)
  const small = spawnBoss(duo)
  const large = spawnBoss(group)
  const boss = bossHudState(large)?.unit
  expect(boss).toMatchObject({ category: 'specialBoss', level: 5, resistance: 14 })
  expect(boss?.maxHp).toBeGreaterThan(bossHudState(small)!.unit.maxHp)
  expect(boss?.power).toBeGreaterThan(bossHudState(small)!.unit.power)
  expect(large.sealed).toBe(true)
  expect(bossPhaseIndex(large, boss!)).toBe(0)
  const opened = playerAction({ ...large, macula: 100 }, 'ash-bastion', 'hero').state
  expect(opened.sealed).toBe(false)
  expect(bossHudState(opened)?.phase.name).toBe('Barreira rompida')
})

it('sincroniza a transição do HUD com habilidades de fase e aplica resistências no combate', () => {
  const wave = fight('observatory', 9)
  expect(bossHudState(wave)).toMatchObject({ layers: 2, unit: { category: 'miniBoss' } })
  const main = spawnBoss(wave)
  const initial = bossHudState(main)!
  expect(initial).toMatchObject({ layers: 4, unit: { category: 'specialBoss', resistance: 12 } })
  const debuffed = playerAction({ ...main, energy: 100 }, 'charge', 'nucleus')
  expect(debuffed.state.units.find(({ id }) => id === 'nucleus')?.effects.find(({ kind }) => kind === 'weakened')?.rounds).toBe(1)
  initial.unit.hp = Math.floor(initial.unit.maxHp / 4)
  const changed = advanceBattle({ ...main, phase: 'resolution' })
  expect(changed.events.some(({ text }) => text.includes('Gelo fraturado'))).toBe(true)
  const next = bossHudState(changed.state)!
  next.unit.hp = next.unit.maxHp
  expect(next.phase.name).toBe('Gelo fraturado')
  expect(bossHudState(changed.state)?.phase.name).toBe('Gelo fraturado')
  const attack = advanceBattle({ ...changed.state, round: 2, queue: ['nucleus'], phase: 'resolution' })
  expect(attack.events).toContainEqual(expect.objectContaining({ ability: 'Estilhaços Antigos' }))
})

it('expõe fichas e tabelas específicas para todos os chefes', () => {
  for (const id of Object.keys(bosses) as (keyof typeof bosses)[]) {
    expect(balance.loot.tables.bosses[id].length).toBeGreaterThan(0)
  }
  const selected = { encounter: 'observatory', challenge: true, tier: 7 } as const
  const boss = encounterBoss(encounterScale(selected))!
  expect(boss).toMatchObject({ level: 60, category: 'specialBoss' })
  expect(boss.recommendedPower).toBeGreaterThan(4000)
  expect(enemyPreview(selected)).toContain('Poder recomendado')
  expect(enemyPreview(selected)).toContain('Sentinela de Cristal')
})
