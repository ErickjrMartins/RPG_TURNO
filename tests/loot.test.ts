import { strengthenRelic } from '../src/domain/strengthening'
import 'fake-indexeddb/auto'
import { expect, it } from 'vitest'
import { balance, parseBalanceConfig } from '../src/content/balance'
import { lootCategory } from '../src/content/loot'
import { rarities } from '../src/content/rarities'
import { expeditionSpoils } from '../src/domain/campaign'
import { craftRelic } from '../src/domain/crafting'
import { claimLogin } from '../src/domain/events'
import { xpAtLevel } from '../src/domain/experience'
import { battleLootTables, enemyGearOdds, gearOdds, gearStreak, lootRandom, rollEnemyEquipment, rollEquipment, rollStock, stockOdds } from '../src/domain/loot'
import { decodeProfile, newProfile, settleAttempt, startAttempt, type Profile } from '../src/domain/profile'
import { addRelic, addStock } from '../src/domain/relicary'
import { SaveRepository } from '../src/persistence/save'
import { expeditionLootOdds } from '../src/ui/loot'

const now = Date.UTC(2026, 11, 4, 12)
const watch = { encounter: 'watch', id: 1, seed: 0 } as const
const tower = { encounter: 'observatory', challenge: true, id: 1, seed: 0 } as const

function ready(level = 9): Profile {
  const profile = newProfile('Iara', 'warrior', 'feminine')
  return { ...profile, hero: { ...profile.hero, xp: xpAtLevel(level) }, completed: ['ruins', 'gate'],
    campaign: { ...profile.campaign, zones: { watch: { clears: 1, stars: 2 }, frostpath: { clears: 1, stars: 2 } } },
  }
}

it('usa exatamente os pesos de referência quando elegíveis e renormaliza quando há restrição', () => {
  const full = gearOdds('observatory', 9, true, undefined, 0)
  expect(full.chance).toBe(0.32)
  expect(full.rarities.map(({ rarity }) => rarity)).toEqual(rarities)
  expect(full.rarities.map(({ probability }) => Number((probability * 100).toFixed(2)))).toEqual([45, 30, 16, 7, 1.7, 0.25, 0.05])
  const early = gearOdds('watch', 2, false, undefined, 0)
  expect(gearOdds('frostpath', 9, false, undefined, 0).chance).toBe(0.34)
  expect(gearOdds('frostpath', 9, true, undefined, 0).chance).toBe(0.32)
  expect(early.rarities.map(({ rarity }) => rarity)).toEqual(['Comum', 'Incomum', 'Raro'])
  expect(early.rarities[0]?.probability).toBe(4500 / 9100)
  expect(gearOdds('observatory', 5, true, undefined, 0).rarities.some(({ rarity }) => rarity === 'Divino')).toBe(false)
  expect(expeditionLootOdds({ ...ready(), campaign: { ...ready().campaign, zones: { observatory: { clears: 1, stars: 2 } } } },
    'observatory', true)).toContain('0,05%')
})

it('sorteia a chance de peça e a raridade em fluxos independentes e reproduzíveis', () => {
  let items = 0, epicOrBetter = 0, divines = 0
  const samples = 120_000
  for (let seed = 0; seed < samples; seed++) {
    const drop = rollEquipment({ ...tower, seed }, 'observatory', 9, 1, 0)
    if (!drop) continue
    items++
    if (rarities.indexOf(drop.rarity) >= rarities.indexOf('Épico')) epicOrBetter++
    if (drop.rarity === 'Divino') divines++
  }
  expect(Math.abs(items / samples - 0.32)).toBeLessThan(0.006)
  expect(Math.abs(epicOrBetter / items - 0.09)).toBeLessThan(0.008)
  expect(divines).toBeGreaterThan(3)
  expect(divines).toBeLessThan(45)
  expect(lootRandom(1, 1, 'equipment:hit')).not.toBe(lootRandom(1, 1, 'equipment:rarity'))
  expect(rollEquipment(tower, 'observatory', 9, 1, 0)).toEqual(rollEquipment(tower, 'observatory', 9, 1, 0))
})

it('compõe fontes por inimigo, chefe, região, expedição, dificuldade e evento', () => {
  const tables = battleLootTables(tower, 9)
  expect(tables.map(({ id }) => id).filter((id) => !id.startsWith('material:'))).toEqual([
    'enemy:glacier:0', 'enemy:frostcat:1', 'enemy:glacier:2', 'boss:observatory',
    'region:ridge', 'dungeon:observatory', 'difficulty:challenge', 'event:expedition',
  ])
  expect(stockOdds(tables, 9).map(({ item }) => item)).toContain('watch-blueprint')
  expect(stockOdds(tables, 2).filter(({ item }) => !item.startsWith('material-'))).toEqual([])
  expect(enemyGearOdds(tables, 9)).toHaveLength(3)
  expect(enemyGearOdds(tables, 9).flatMap(({ rarities }) => rarities.map(({ rarity }) => rarity)))
    .not.toContain('Épico')
  expect(enemyGearOdds(battleLootTables(watch, 9), 9)).toHaveLength(0)
  for (let seed = 0; seed < 1000; seed++) {
    for (const award of rollEnemyEquipment(tables, { ...tower, seed }, 9, 1)) {
      expect(['Comum', 'Incomum', 'Raro']).toContain(award.rarity)
    }
  }
  expect(lootCategory('ice-trophy')).toBe('boss')
  const gate = battleLootTables({ encounter: 'gate' }, 2)
  expect(rollStock(gate, 5, 1, 2)).toEqual([{ kind: 'stock', item: 'warden-trophy', amount: 1, source: 'boss:gate' }])
  expect(battleLootTables({ encounter: 'gate' }, 2, true)).toHaveLength(2)
})

it('sorteia quantidades inclusivas por posição e mantém garantias', () => {
  const guaranteed = [{ id: 'event:test', level: 5, label: 'Teste', rows: [
    { item: 'ash', chance: 1, min: 1, max: 4, minEnemy: 5, minHero: 5 },
    { item: 'ichor', chance: 0, min: 1, max: 1, minEnemy: 5, minHero: 5 },
  ] }] as const
  expect(rollStock(guaranteed, 30, 1, 4)).toEqual([])
  const quantities = new Set(Array.from({ length: 32 }, (_, seed) => rollStock(guaranteed, seed, 1, 5)[0]?.amount))
  expect(quantities).toEqual(new Set([1, 2, 3, 4]))
  const nest = { encounter: 'nest', id: 5, teamSize: 4, challenge: true } as const
  expect(Array.from({ length: 30 }, (_, seed) => expeditionSpoils({ ...nest, seed }, 'nest', false, 6))
    .some((spoils) => new Set(spoils.map(({ relic, rarity }) => `${relic}/${rarity}`)).size > 1)).toBe(true)
})

it('garante a sexta vitória elegível, preserva outros contadores e registra uma única entrega', () => {
  const missSeed = Array.from({ length: 100 }, (_, seed) => seed)
    .find((seed) => !rollEquipment({ ...watch, seed }, 'watch', 9, 1, 0))!
  const key = gearStreak('watch', false)
  let profile = ready()
  for (let misses = 1; misses <= 5; misses++) {
    const fight = startAttempt(profile, 'watch', missSeed)
    profile = settleAttempt(fight, fight.pending!, 'victory', now)
    expect(profile.loot?.misses[key]).toBe(misses)
  }
  const defeat = startAttempt(profile, 'watch', missSeed)
  expect(settleAttempt(defeat, defeat.pending!, 'defeat', now).loot).toBe(profile.loot)
  const first = startAttempt(profile, 'hollow', missSeed)
  expect(settleAttempt(first, first.pending!, 'victory', now).loot?.misses[key]).toBe(5)
  const guaranteed = startAttempt(profile, 'watch', missSeed)
  const won = settleAttempt(guaranteed, guaranteed.pending!, 'victory', now)
  expect(won.loot?.misses[key]).toBeUndefined()
  expect(won.loot?.history[0]).toMatchObject({ id: `battle-${guaranteed.pending?.id}`, protected: true, revision: '12.0.0' })
  expect(won.loot?.history[0]?.awards).toEqual(expect.arrayContaining([
    expect.objectContaining({ kind: 'equipment' }), expect.objectContaining({ kind: 'gold' }), expect.objectContaining({ kind: 'xp' }),
  ]))
  expect(settleAttempt(won, guaranteed.pending!, 'victory', now)).toBe(won)
  expect(decodeProfile(JSON.parse(JSON.stringify(won)))?.loot).toEqual(won.loot)
  expect(decodeProfile(ready())?.loot).toBeUndefined()
})

it('grava espólio, inventário e recibo em uma transação e recusa segunda aba desatualizada', async () => {
  const firstTab = await SaveRepository.open()
  const secondTab = await SaveRepository.open()
  try {
    const base = await firstTab.commit(null, () => startAttempt(ready(), 'watch', 1))
    const attempt = base.pending!
    const changes = await Promise.allSettled([firstTab, secondTab].map((tab) =>
      tab.commit(base.revision, (current) => settleAttempt(current!, attempt, 'victory', now))))
    expect(changes.map(({ status }) => status).sort()).toEqual(['fulfilled', 'rejected'])
    const saved = (await firstTab.load())!
    expect(saved.loot?.history).toHaveLength(1)
    expect(saved.campaign.zones.watch?.clears).toBe(2)
    expect(saved.relicary.stock.marks).toBe(2)
    expect(settleAttempt(saved, attempt, 'victory', now)).toBe(saved)
  } finally {
    firstTab.close()
    secondTab.close()
  }
})

it('audita o evento diário, aplica a pedra ao refino e recompõe uma peça com receita e fragmentos', () => {
  const daily = claimLogin(ready(), now)
  expect(daily.loot?.history[0]).toMatchObject({ id: expect.stringMatching(/^login-/), awards: expect.arrayContaining([expect.objectContaining({ kind: 'xp' })]) })
  expect(() => claimLogin(daily, now)).toThrow('já resgatada')
  const profile = ready()
  const relicary = addStock(addRelic(profile.relicary, 'veil-edge'), { 'refinement-stone': 1, ash: 15, 'relic-fragment': 6 })
  const refined = strengthenRelic({ ...profile, gold: 10, relicary }, 'veil-edge', () => 0).profile.relicary
  expect(refined.relics[0]?.refine).toBe(1)
  expect(refined.stock['refinement-stone']).toBeUndefined()
  expect(() => craftRelic({ ...profile, relicary: refined }, 'ash-mantle', 'fragments')).toThrow('Diagrama de Vigília')
  const forged = craftRelic({ ...profile, relicary: addStock(refined, { 'watch-blueprint': 1 }) }, 'ash-mantle', 'fragments')
  expect(forged.relicary.stock['watch-blueprint']).toBe(1)
  expect(forged.relicary.stock['relic-fragment']).toBeUndefined()
  expect(forged.relicary.relics.at(-1)?.id).toBe('ash-mantle')
})

it('valida pesos, probabilidades, IDs, intervalos e exclusividade das tabelas', () => {
  const loot = balance.loot
  const withRow = (row: Partial<(typeof loot.tables.events.login)[number]>) => ({
    ...balance, loot: { ...loot, tables: { ...loot.tables, events: { ...loot.tables.events, login: [{ ...loot.tables.events.login[0]!, ...row }] } } },
  })
  expect(() => parseBalanceConfig(withRow({ chance: 1.25 }))).toThrow('chance')
  expect(() => parseBalanceConfig(withRow({ min: 3, max: 2 }))).toThrow('quantidade')
  expect(() => parseBalanceConfig(withRow({ item: 'ice-trophy' }))).toThrow('exclusivos')
  expect(() => parseBalanceConfig({ ...balance, loot: { ...loot, equipment: { ...loot.equipment,
    rarityWeights: { ...loot.equipment.rarityWeights, Divino: 6 },
  } } })).toThrow('10.000')
})
