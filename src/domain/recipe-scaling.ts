import { balance, type BalanceConfig } from '../content/balance'
import { zonesIds, type ZoneId } from '../content/campaign'
import { equipmentTier, tierChallengeZone } from '../content/equipment-tiers'
import { lootCategory } from '../content/loot'
import { familyMaterialId, materialFamilyIds } from '../content/material-families'
import { familyMaterial, type StockId } from '../content/materials'
import type { Rarity } from '../content/rarities'
import type { relicCategories } from '../content/relics'
import { repeatableExpeditionAwards } from './campaign'
import { battleLootTables, stockOdds } from './loot'
import { encounterScale } from './enemy-scaling'

type Scaling = BalanceConfig['crafting']['scaling']
export interface RecipeScale {
  tier: number
  rarity: Rarity
  category: keyof typeof relicCategories
  method: keyof Scaling['budget']
}
type MaterialKind = keyof Scaling['materials']
type Yield = Partial<Record<StockId, number>>
const yieldsByRevision = new WeakMap<BalanceConfig, Map<number, Yield>>()

export function scaledMaterialQuantity(base: number, scale: RecipeScale, kind: MaterialKind, yieldPerEffort: number, config = balance.crafting.scaling) {
  const multiplier = config.rarity[scale.rarity] * config.category[scale.category] * config.materials[kind]
  const quantity = Math.ceil(base * config.tierBase ** (scale.tier - 1) * multiplier)
  const budget = config.budget[scale.method] * (kind === 'boss' ? config.bossBudgetFraction : 1)
  const limit = yieldPerEffort > 0 ? Math.max(1, Math.floor(yieldPerEffort * budget)) : base
  return { amount: Math.min(quantity, limit), limited: quantity > limit }
}

function expeditionYield(zone: ZoneId, challenge: boolean, tier?: number): Yield {
  const attempt = { encounter: zone, challenge: challenge ? true as const : undefined, tier }
  const { level } = encounterScale(attempt)
  const weights = balance.crafting.scaling.effort
  const effort = tier ? weights.tierChallenge + weights.tierStep * (tier - 2) : challenge ? weights.challenge : weights.normal
  const result: Yield = {}
  for (const { item, amount } of repeatableExpeditionAwards(zone, challenge, tier)) result[item] = amount / effort
  for (const { item, min, max, chance } of stockOdds(battleLootTables(attempt), level)) {
    result[item] = (result[item] ?? 0) + chance * (min + max) / (2 * effort)
  }
  return result
}

function bestRepeatableYield(tier: number): Yield {
  let directYields = yieldsByRevision.get(balance)
  if (!directYields) {
    directYields = new Map()
    yieldsByRevision.set(balance, directYields)
  }
  const saved = directYields.get(tier)
  if (saved) return saved
  const routes = tier === 1
    ? zonesIds.filter((zone) => zone !== 'nest').flatMap((zone) => [expeditionYield(zone, false), expeditionYield(zone, true)])
    : [expeditionYield(tierChallengeZone, true, tier)]
  const result: Yield = {}
  for (const route of routes) {
    for (const [id, yieldPerEffort] of Object.entries(route) as [StockId, number][]) result[id] = Math.max(result[id] ?? 0, yieldPerEffort)
  }
  directYields.set(tier, result)
  return result
}

export function materialYield(id: StockId, tier: number): number {
  const material = familyMaterial(id)
  if (material) {
    const { family, tier: sourceTier } = material
    const yields = bestRepeatableYield(sourceTier)
    const direct = yields[id] ?? 0
    if (sourceTier === 1) return direct
    const lower = bestRepeatableYield(sourceTier - 1)[familyMaterialId(sourceTier - 1, family)] ?? 0
    const fusion = lower / balance.materials.families[family].refineUnits
    const residue = family === 'ore' ? (yields[equipmentTier(sourceTier)!.materialId] ?? 0) / balance.materials.residueInput : 0
    return Math.max(direct, fusion, residue)
  }
  const yields = bestRepeatableYield(tier)
  let best = yields[id] ?? 0
  for (const family of materialFamilyIds) {
    const { recycle } = balance.materials.families[family]
    if (recycle.output !== id) continue
    const input = Math.max(yields[familyMaterialId(tier, family)] ?? 0, bestRepeatableYield(1)[familyMaterialId(1, family)] ?? 0)
    best = Math.max(best, input * recycle.quantity / recycle.input)
  }
  return best
}

export function ingredientCost(id: StockId, base: number, scale: RecipeScale) {
  const material = familyMaterial(id)
  const category = lootCategory(id)
  const kind: MaterialKind = category === 'boss' || id === 'curse-core' ? 'boss'
    : material ? (balance.materials.families[material.family].rarity === 'Comum' ? 'common' : 'rare')
      : category === 'rare' || category === 'fragment' || category === 'enhancement' || id === 'awakening' ? 'rare' : 'common'
  return scaledMaterialQuantity(base, scale, kind, materialYield(id, scale.tier))
}
