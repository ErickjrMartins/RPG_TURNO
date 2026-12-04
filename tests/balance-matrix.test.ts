import { expect, it } from 'vitest'
import { balance } from '../src/content/balance'
import { classIds } from '../src/content/classes'
import { equipmentTiers, tierExtraPieces } from '../src/content/equipment-tiers'
import { materialsOfTier } from '../src/content/materials'
import { equipmentRates, rarities, rarityRank } from '../src/content/rarities'
import { relics, relicSpec, type RelicId } from '../src/content/relics'
import { combatPowerFor } from '../src/domain/combat-power'
import { grantCredits } from '../src/domain/economy'
import { equipmentBonuses, gemSlotsFor } from '../src/domain/equipment-scaling'
import { levelFor, xpAtLevel } from '../src/domain/experience'
import { criticalChanceFor } from '../src/domain/hero-combat'
import { materialTasks } from '../src/domain/materials'
import { attributesFor, equip, newProfile } from '../src/domain/profile'
import { createRelic } from '../src/domain/relicary'
import { simulateCrafting } from './support/balance-crafting'

it('valida os limiares de XP e o crescimento de atributos e poder para todas as classes e níveis', () => {
  const curve = balance.experience.hero
  for (const classId of classIds) {
    const hero = newProfile('Auditoria', classId, 'feminine')
    const base = balance.character.classes[classId]
    const growth = balance.character.heroGrowth.overrides[classId] ?? balance.character.heroGrowth.standard
    let power = 0
    for (let level = 1; level <= curve.maxLevel; level++) {
      const xp = xpAtLevel(level)
      const profile = { ...hero, hero: { ...hero.hero, xp } }
      const stats = attributesFor(profile)
      expect(levelFor(xp)).toBe(level)
      if (level > 1) expect(levelFor(xp - 1)).toBe(level - 1)
      if (level < curve.maxLevel && !curve.xpThresholds) expect(xpAtLevel(level + 1) - xp).toBe(Math.floor(curve.baseXp * level ** curve.exponent))
      expect([stats.hp, stats.power, stats.defense]).toEqual([base.hp + (level - 1) * growth.hp, base.power + (level - 1) * growth.power, base.defense + (level - 1) * growth.defense])
      expect(combatPowerFor(profile)).toBeGreaterThan(power)
      power = combatPowerFor(profile)
    }
  }
})

it('respeita os tetos de cada peça e os limites agregados dos conjuntos de cada tier', () => {
  for (const id of Object.keys(relics) as RelicId[]) for (const rarity of rarities) {
    if (rarityRank(rarity) < rarityRank(relicSpec(id).rarity)) continue
    const item = createRelic(id, id, 'dungeon', rarity)
    for (const rank of [0, 5, balance.enhancement.refine.maxRank]) for (const effect of equipmentRates) {
      const stats = equipmentBonuses({ ...item, grade: balance.enhancement.grade.max, refine: rank, strengtheningStart: 0,
        enchantment: effect, edition: { ...item.edition!, attunement: effect } })
      expect(Object.values(stats).every((value) => Number.isFinite(value) && value >= 0)).toBe(true)
      expect(stats[effect]).toBeLessThanOrEqual(balance.equipment.percentScaling[effect].itemCap)
    }
  }

  for (const classId of classIds) for (const tier of equipmentTiers.slice(1)) {
    const hero = newProfile('Auditoria', classId, 'feminine')
    let profile = { ...hero, hero: { ...hero.hero, xp: xpAtLevel(tier.minLevel) } }
    const pieceIds = [tier.weapon, tier.armor, ...tierExtraPieces(tier.id).map(({ id }) => id)]
    const pieces = pieceIds.map((id) => {
      const item = { ...createRelic(id, id, 'dungeon', 'Divino'), refine: 15, strengtheningStart: 0, grade: 3,
        enchantment: tier.specialization, setMark: 'hunter' as const }
      item.pins = Array.from({ length: gemSlotsFor(item) }, () => 'pin-aim')
      return item
    })
    profile.relicary.relics = pieces
    for (const item of pieces) profile = equip(profile, item.key)
    expect(Object.values(profile.relicary.slots)).toHaveLength(8)
    const stats = attributesFor(profile)
    expect(criticalChanceFor(stats)).toBeLessThanOrEqual(balance.combat.critical.maxChance)
    for (const rate of equipmentRates) expect(stats[rate]).toBeLessThanOrEqual(balance.equipment.percentScaling[rate].totalCap)
    expect(Number.isSafeInteger(combatPowerFor(profile))).toBe(true)
  }
})

it('confere os rendimentos e o orçamento de fabricação da arma, da armadura e do projeto lendário', { timeout: 15_000 }, () => {
  for (const sample of simulateCrafting(256)) {
    expect(sample.credits).toBeGreaterThan(0)
    expect(sample.completed).toBe(sample.samples)
    expect(sample.median).toBeGreaterThanOrEqual(1)
    expect(sample.p90).toBeGreaterThanOrEqual(sample.median!)
    expect(sample.p90).toBeLessThanOrEqual(20)
  }
})

it('valida o teto diário ao gastar no mesmo dia e impede lucro ao refinar materiais para revenda', () => {
  let profile = newProfile('Auditoria', 'warrior', 'feminine')
  const now = Date.UTC(2026, 11, 4)
  for (let payment = 0; payment < 20; payment++) {
    profile = grantCredits(profile, 82, now, 'repeat')
    profile = grantCredits(profile, 30, now, 'merchant')
    profile = { ...profile, gold: 0 }
  }
  expect(profile.economyDay?.repeat).toBe(balance.economy.repeatCreditsPerDay)
  expect(profile.economyDay?.merchant).toBe(balance.economy.merchantCreditsPerDay)
  expect(grantCredits(profile, 20, now - 100, 'repeat')).toBe(profile)
  expect(grantCredits(profile, 20, now + 86_400_000, 'repeat').gold).toBe(20)
  for (const tier of equipmentTiers.slice(0, -1)) for (const material of materialsOfTier(tier.id)) {
    const task = materialTasks(profile, material, now).find(({ action }) => action === 'refine')!
    const target = materialsOfTier(tier.id + 1).find(({ id }) => id === task.output?.id)!
    expect(target.price * task.output!.quantity + task.credits).toBeLessThan(material.price * task.input.quantity)
  }
})
