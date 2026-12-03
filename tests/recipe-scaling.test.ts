import { expect, it } from 'vitest'
import { balance, parseBalanceConfig } from '../src/content/balance'
import { equipmentTier, tierChallengeZone } from '../src/content/equipment-tiers'
import { familyMaterialId } from '../src/content/material-families'
import type { StockId } from '../src/content/materials'
import { expeditionSpoils } from '../src/domain/campaign'
import { craftRelic, craftingDetails, type CraftMethod } from '../src/domain/crafting'
import { xpAtLevel } from '../src/domain/experience'
import { newProfile, startAttempt } from '../src/domain/profile'
import { ingredientCost, materialYield, scaledMaterialQuantity, type RecipeScale } from '../src/domain/recipe-scaling'
import { forgeView } from '../src/ui/smithing'

const weapon = { tier: 1, rarity: 'Comum', category: 'weapon', method: 'standard' } as const
const config = balance.crafting.scaling
const profile = () => {
  const blank = newProfile('Iara', 'warrior', 'feminine')
  return { ...blank, completed: ['ruins', 'gate'] as ('ruins' | 'gate')[], gold: 200,
    hero: { ...blank.hero, xp: xpAtLevel(90) } }
}

it('arredonda a fórmula por tier, categoria, raridade da peça e classe do ingrediente', () => {
  const scale: RecipeScale = { ...weapon, tier: 4, rarity: 'Lendário' }
  expect(scaledMaterialQuantity(4, scale, 'common', 100)).toEqual({ amount: 14, limited: false })
  expect(scaledMaterialQuantity(4, scale, 'rare', 100).amount).toBe(11)
  expect(scaledMaterialQuantity(4, scale, 'boss', 100).amount).toBe(8)
  expect(config.rarity['Lendário']).not.toBe(balance.equipment.rarities['Lendário'].multiplier)
  expect((['weapon', 'armor', 'accessory'] as const).map((category) =>
    scaledMaterialQuantity(10, { ...weapon, category }, 'common', 100).amount)).toEqual([11, 10, 9])
  const altered = { ...config, tierBase: 1.5 }
  expect(scaledMaterialQuantity(4, scale, 'common', 100, altered).amount).toBe(21)
  expect(scaledMaterialQuantity(4, { ...scale, rarity: 'Divino' }, 'common', 100).amount).toBe(17)
})

it('limita ingredientes pelo esforço da fonte, sem contar conquistas de uma vez ou diárias', () => {
  const late: RecipeScale = { ...weapon, tier: 10 }
  const tower = equipmentTier(late.tier)!
  expect(ingredientCost(tower.materialId, 6, late)).toEqual({ amount: 10, limited: true })
  expect(materialYield(tower.materialId, late.tier)).toBe(2 / (config.effort.tierChallenge + 8 * config.effort.tierStep))
  const bossCore = familyMaterialId(4, 'boss-core')
  expect(ingredientCost(bossCore, 2, { ...late, tier: 4, method: 'signature', rarity: 'Lendário' })).toEqual({ amount: 3, limited: true })
  expect(materialYield('curse-core', 1)).toBe(0.5)
  expect(materialYield('warden-trophy', 1)).toBe(0)
  expect(materialYield('abyssal-weapon-plan', 4)).toBe(0)
  expect(scaledMaterialQuantity(2, late, 'boss', 0)).toEqual({ amount: 2, limited: true })
})

it('cobra a mesma quantidade exibida e recalcula a falta antes de gravar', () => {
  const hero = profile()
  const tier = equipmentTier(10)!
  const quote = craftingDetails(hero, tier.weapon)
  expect(quote.recipe?.materials[tier.materialId]).toBe(10)
  expect(quote.materials.find(({ id }) => id === tier.materialId)).toMatchObject({ amount: 10, available: 0, missing: 10 })
  expect(forgeView(hero, 10, '')).toContain('Custos limitados pelo rendimento das expedições.')
  const stock = Object.fromEntries(quote.materials.map(({ id, amount }) => [id, amount]))
  const short = { ...hero, relicary: { ...hero.relicary, stock: { ...stock, [tier.materialId]: 9 } } }
  expect(() => craftRelic(short, tier.weapon)).toThrow('Materiais insuficientes.')
  expect(short.relicary.stock[tier.materialId]).toBe(9)
  const supplied = { ...hero, relicary: { ...hero.relicary, stock } }
  const locked = startAttempt(supplied, 'watch', 1)
  expect(() => craftRelic(locked, tier.weapon)).toThrow('após a primeira missão')
  const made = craftRelic(supplied, tier.weapon)
  expect(made.relicary.stock).toEqual({})
  expect(made.relicary.relics[0]?.id).toBe(tier.weapon)
})

it('calibra o total de arma e armadura com o saque de uma mesma série de vitórias', () => {
  function winsFor(tierId: number, method: CraftMethod) {
    const tier = equipmentTier(tierId)!
    const counts: Partial<Record<StockId, number>> = {}
    for (const id of [tier.weapon, tier.armor]) {
      for (const { id: material, amount } of craftingDetails(profile(), id, method).materials) counts[material] = (counts[material] ?? 0) + amount
    }
    const requirements = Object.entries(counts) as [StockId, number][]
    return Array.from({ length: 128 }, (_, run) => {
      const stock: Partial<Record<StockId, number>> = {}
      for (let wins = 1; wins <= 40; wins++) {
        const attempt = { id: wins, seed: (Math.imul(run + 1, 1664525) + wins) >>> 0, encounter: tierChallengeZone, tier: tierId, challenge: true } as const
        const spoils = expeditionSpoils(attempt, tierChallengeZone, false, tier.minLevel)[0]!
        for (const [material, amount] of Object.entries(spoils.rewards) as [StockId, number][]) stock[material] = (stock[material] ?? 0) + amount
        if (requirements.every(([material, amount]) => (stock[material] ?? 0) >= amount)) return wins
      }
      return 41
    }).sort((a, b) => a - b)
  }
  expect(winsFor(2, 'standard')[64]).toBe(9)
  expect(winsFor(10, 'standard')[115]).toBe(11)
  const regional = winsFor(10, 'regional')
  expect(regional[64]).toBeLessThanOrEqual(10)
  expect(regional[115]).toBeLessThanOrEqual(14)
})

it('valida crescimento, pesos decrescentes por disponibilidade e orçamento', () => {
  const withScaling = (scaling: typeof config) => ({ ...balance, crafting: { ...balance.crafting, scaling } })
  expect(() => parseBalanceConfig(withScaling({ ...config, tierBase: 0.8 }))).toThrow('crafting.scaling.tierBase')
  expect(() => parseBalanceConfig(withScaling({ ...config, materials: { ...config.materials, boss: 2 } }))).toThrow('crafting.scaling')
  expect(() => parseBalanceConfig(withScaling({ ...config, rarity: { ...config.rarity, Divino: 0.5 } }))).toThrow('crafting.scaling')
  expect(() => parseBalanceConfig(withScaling({ ...config, budget: { ...config.budget, standard: 100 } }))).toThrow('crafting.scaling.budget.standard')
})
