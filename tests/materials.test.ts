import { expect, it } from 'vitest'
import { balance, parseBalanceConfig } from '../src/content/balance'
import { equipmentTiers, tierChallengeZone } from '../src/content/equipment-tiers'
import { familyMaterialId, materialFamilyIds } from '../src/content/material-families'
import { familyMaterial, materialsOfTier } from '../src/content/materials'
import { craftRelic, craftingDetails } from '../src/domain/crafting'
import { xpAtLevel } from '../src/domain/experience'
import { battleLootTables, rollStock, stockOdds } from '../src/domain/loot'
import { materialTasks, workMaterial } from '../src/domain/materials'
import { decodeProfile, newProfile, settleAttempt, startAttempt, type Profile } from '../src/domain/profile'
import { addStock } from '../src/domain/relicary'
import { materialWorkshop } from '../src/ui/materials'

const ore = familyMaterialId(1, 'ore')
const steel = familyMaterialId(2, 'ore')
const essence = familyMaterialId(1, 'essence')
const now = Date.UTC(2026, 11, 4, 12)
const tower = { encounter: tierChallengeZone, tier: 2, challenge: true } as const

function ready(level: number): Profile {
  const profile = newProfile('Iara', 'warrior', 'feminine')
  return { ...profile, gold: 100, hero: { ...profile.hero, xp: xpAtLevel(level) }, completed: ['ruins', 'gate'],
    campaign: { ...profile.campaign, zones: { frostpath: { clears: 1, stars: 2 } } },
  }
}

it('registra 11 famílias em cada tier com catálogo acessível e origens válidas', () => {
  const catalog = equipmentTiers.flatMap(({ id }) => [...materialsOfTier(id)])
  expect(materialFamilyIds).toHaveLength(11)
  expect(new Set(catalog.map(({ id }) => id)).size).toBe(110)
  expect(catalog.filter(({ family }) => family === 'ore').map(({ name }) => name)).toEqual([
    'Ferro', 'Aço', 'Obsidiana', 'Minério Abissal', 'Minério Ancestral',
    'Minério Imperial', 'Minério Primordial', 'Minério Celestial', 'Minério Caótico', 'Minério Divino',
  ])
  for (const material of catalog) {
    expect(familyMaterial(material.id)).toBe(material)
    expect(material.price).toBeGreaterThan(0)
    expect(balance.equipment.rarities[material.rarity]).toBeDefined()
    const rule = balance.materials.families[material.family]
    expect(rule.drop.regions.length).toBeGreaterThan(0)
    expect(rule.drop.max).toBeGreaterThanOrEqual(rule.drop.min)
    if (material.tier >= 2) {
      const tables = battleLootTables({ ...tower, tier: material.tier }, 100)
      expect(stockOdds(tables, 100).find(({ item }) => item === material.id)?.chance).toBe(rule.drop.chance)
    }
  }
})

it('vincula drops à região, ao nível e à dificuldade', () => {
  const odds = (encounter: 'watch' | 'drowned' | 'frostpath', challenge?: true) =>
    stockOdds(battleLootTables({ encounter, challenge }, 100), 100).map(({ item }) => item)
  expect(odds('watch')).toContain(ore)
  expect(odds('watch')).not.toContain('material-1-crystal')
  expect(odds('watch')).not.toContain('material-1-stone')
  expect(odds('watch', true)).toContain('material-1-stone')
  expect(odds('drowned', true)).toContain('material-1-ascension')
  expect(odds('frostpath')).toContain('material-1-crystal')
  expect(odds('frostpath', true)).not.toContain(steel)
  expect(rollStock(battleLootTables(tower, 9), 1, 1, 9).some(({ item }) => item === steel)).toBe(false)
  const amounts = Array.from({ length: 20 }, (_, seed) => rollStock(battleLootTables(tower, 10), seed, 1, 10)
    .find(({ item }) => item === steel)?.amount)
  expect(new Set(amounts)).toEqual(new Set([2, 3]))
})

it('liquida os materiais no espólio e mantém o registro e o estoque ao recarregar', () => {
  const active = startAttempt(ready(10), tierChallengeZone, 7, tower)
  const won = settleAttempt(active, active.pending!, 'victory', now)
  expect(won.relicary.stock[steel]).toBeGreaterThanOrEqual(2)
  expect(won.relicary.stock['material-2-boss-core']).toBe(1)
  expect(won.relicary.stock['tier-2-residue']).toBe(2)
  expect(won.loot?.history[0]?.awards).toEqual(expect.arrayContaining([
    expect.objectContaining({ item: steel, source: 'material:region:observatory:ore' }),
  ]))
  expect(decodeProfile(JSON.parse(JSON.stringify(won)))?.relicary.stock).toEqual(won.relicary.stock)
  expect(settleAttempt(won, active.pending!, 'victory', now)).toBe(won)
  expect(settleAttempt(active, active.pending!, 'defeat', now).relicary.stock[steel]).toBeUndefined()
})

it('refina, reaproveita resíduos, prepara energia e vende dentro do teto', () => {
  const hero = ready(10)
  const input = { ...hero, relicary: addStock(hero.relicary, { [ore]: 6, [essence]: 3, 'tier-2-residue': 2 }) }
  expect(() => workMaterial({ ...input, hero: ready(9).hero }, ore, 'refine')).toThrow('Requer nível 10')
  expect(() => workMaterial(startAttempt(input, 'watch', 1), ore, 'refine')).toThrow('após a primeira missão')
  const refined = workMaterial(input, ore, 'refine').profile
  expect(refined.relicary.stock).toMatchObject({ [ore]: 3, [steel]: 1 })
  const salvaged = workMaterial(refined, steel, 'residue').profile
  expect(salvaged.relicary.stock[steel]).toBe(2)
  expect(salvaged.relicary.stock['tier-2-residue']).toBeUndefined()
  const prepared = workMaterial(salvaged, essence, 'convert').profile
  expect(prepared.relicary.stock.energy).toBe(1)
  expect(prepared.relicary.stock[essence]).toBeUndefined()
  expect(() => workMaterial({ ...prepared, gold: 499 }, ore, 'sell')).toThrow('Tesouraria')
  const sold = workMaterial(prepared, ore, 'sell').profile
  expect(sold.gold).toBe(prepared.gold + 2)
  expect(sold.relicary.stock[ore]).toBe(2)
  expect(materialTasks(ready(100), familyMaterial('material-10-ore')!).map(({ action }) => action)).toEqual(['convert', 'residue', 'sell'])
})

it('fabrica com materiais do tier sem substituir as receitas de resíduos', () => {
  const model = equipmentTiers[1]!.weapon
  const profile = ready(10)
  expect(craftingDetails(profile, model).materials.some(({ id }) => id === 'tier-2-residue')).toBe(true)
  const supplied = { ...profile, relicary: addStock(profile.relicary, {
    [steel]: 9, 'material-2-crystal': 4, 'material-2-catalyst': 3,
  }) }
  expect(() => craftRelic(supplied, model)).toThrow('Materiais insuficientes')
  const made = craftRelic(supplied, model, 'regional')
  expect(made.relicary.relics[0]).toMatchObject({ id: model, edition: { level: 10, source: 'craft' } })
  expect(made.relicary.stock).toEqual({})
  expect(made.gold).toBeLessThan(supplied.gold)
  expect(craftingDetails(profile, 'gate-insignia', 'regional').recipe).toBeUndefined()
})

it('exibe origem, quantidade e valor e rejeita refinamento com arbitragem', () => {
  const workshop = materialWorkshop(ready(9), { tier: 1, selected: ore, message: '' })
  for (const text of ['Oficina de Materiais', 'Ferro', 'Distrito Interditado', '2–3 un. · 100%', 'Venda · 2 créditos', 'Requer nível 10']) {
    expect(workshop).toContain(text)
  }
  expect(() => parseBalanceConfig({ ...balance, materials: { ...balance.materials, salePerTier: 100 } })).toThrow('multiplicar créditos')
})
