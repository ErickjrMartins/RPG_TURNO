import { balance } from '../content/balance'
import type { TroopId } from '../content/adventure'
import type { ClassId } from '../content/classes'
import { equipmentTier } from '../content/equipment-tiers'
import type { EquipmentRate, Rarity } from '../content/rarities'
import { equipmentRateKeys, pins, relicAttributes, relicSpec, type Bonuses, type EquipmentRates, type RelicId, type StockId } from '../content/relics'
import type { Relic } from './relicary'

export type EquipmentSource = keyof typeof balance.equipment.acquisitionLevels
export type EquipmentOwner = 'hero' | TroopId
export type EquipmentPrecision = 'combat' | 'power'
export interface EquipmentEdition {
  source: EquipmentSource
  level: number
  rarity?: Rarity
  attunement?: EquipmentRate
  boundTo?: EquipmentOwner
  recipeId?: string
}

export type GearWearer = { owner: 'hero'; classId: ClassId; level: number } | { owner: TroopId; level: number }

export function equipmentEdition(id: Relic['id'], source: EquipmentSource, rarity?: Rarity): EquipmentEdition {
  const family = relicSpec(id).family
  const level = family === undefined ? balance.equipment.acquisitionLevels[source] : equipmentTier(family)!.minLevel
  return { source, level, ...(rarity ? { rarity } : {}) }
}

type EquipmentRecipe = Omit<NonNullable<typeof balance.crafting.recipes>[number], 'materials'> & {
  materials: Readonly<Partial<Record<StockId, number>>>
}

export function equipmentRecipe(id: Relic['id']): EquipmentRecipe | undefined {
  const tier = equipmentTier(relicSpec(id).family ?? 1)!
  if (tier.id === 1) {
    if (!relicSpec(id).family) return balance.crafting.recipes?.find(({ outputId }) => outputId === id)
    const { ash, ichor, credits } = balance.equipment.collections.recruitsArmor
    return { id: `forge-${id}`, outputId: id, outputQuantity: 1, materials: { ash, ichor }, credits, successChance: null }
  }
  const { residue, ash, ichor, baseCredits, creditsPerTier } = balance.crafting.tierRecipes
  return {
    id: `forge-${id}`, outputId: id, outputQuantity: 1,
    materials: { [tier.materialId]: residue, ...(ash ? { ash } : {}), ...(ichor ? { ichor } : {}) },
    credits: baseCredits + creditsPerTier * (tier.id - 1), successChance: null,
  }
}

export function rarityFor(item: Pick<Relic, 'id' | 'edition'>): Rarity {
  return item.edition?.rarity ?? relicSpec(item.id).rarity
}

export function equipmentBlock(item: Relic, wearer: GearWearer): string | undefined {
  const spec = relicSpec(item.id)
  if (item.edition?.boundTo && item.edition.boundTo !== wearer.owner) return 'Esta relíquia está vinculada a outro portador.'
  const level = item.edition?.level ?? 1
  if (wearer.level < level) return `Requer nível ${level}.`
  if (wearer.owner === 'hero' ? !spec.classes.includes(wearer.classId) : !spec.troop) return 'A relíquia é incompatível com este portador.'
  return undefined
}

export function gemSlotsFor(item: Pick<Relic, 'grade' | 'id' | 'edition'>): number {
  const extra = item.edition ? balance.equipment.rarities[rarityFor(item)].extraSockets : 0
  return item.grade + balance.enhancement.pinSlotsAboveGrade + extra
}

export function equipmentDetails(item: Relic) {
  const spec = relicSpec(item.id)
  return {
    ...spec,
    rarity: rarityFor(item),
    key: item.key,
    requiredLevel: item.edition?.level ?? 1,
    tier: equipmentTier(spec.family ?? 1)!,
    strengthening: item.refine,
    gemSlots: gemSlotsFor(item),
    recipe: equipmentRecipe(item.id),
    source: item.edition?.source ?? ('legacy' as const),
    binding: item.edition ? spec.binding : ('free' as const),
    boundTo: item.edition?.boundTo,
    recipeId: item.edition?.recipeId,
  }
}

export function baseRelicAttributes(id: RelicId): Bonuses {
  const { primary, secondary } = relicSpec(id)
  return { ...primary, ...secondary }
}

export function equipmentBonuses(item: Relic, precision: EquipmentPrecision = 'combat'): Required<Bonuses> & EquipmentRates & { affinity: number } {
  const { equipment } = balance
  const spec = relicSpec(item.id)
  const base = baseRelicAttributes(item.id)
  const historicalRank = item.strengtheningStart ?? item.refine
  const rankMultiplier = equipment.flatScaling.refineBase ** (item.refine - historicalRank)
  const result = { hp: 0, power: 0, defense: 0, precision: 0, resistance: 0, criticalChance: 0, damageReduction: 0, speedBonus: 0,
    affinity: item.grade >= equipment.affinity.minGrade ? spec.special.affinity ?? 0 : 0 }

  if (item.edition) {
    const { levelStep, refineBase, maxMultiplier, maxItemLevel } = equipment.flatScaling
    const levels = Math.min(item.edition.level, maxItemLevel) - 1
    const tier = equipmentTier(spec.family ?? 1)!
    const grade = equipment.gradeMultipliers[item.grade - balance.enhancement.grade.min]!
    const levelsInTier = Math.max(0, levels + 1 - tier.minLevel)
    const multiplier = tier.statBudget * Math.min(maxMultiplier,
      (1 + levelStep * levelsInTier) * equipment.rarities[rarityFor(item)].multiplier * grade * refineBase ** historicalRank)
    for (const key of relicAttributes) {
      const amount = (base[key] ?? 0) * multiplier
      result[key] = precision === 'combat' ? Math.round(amount) : amount
    }
    for (const key of equipmentRateKeys) {
      const curve = equipment.percentScaling[key]
      const attunement = item.edition.attunement === key ? equipment.attunementBonuses[key] : 0
      const raw = (spec.special[key] ?? 0) * (1 + levels * curve.levelStep + item.refine * curve.refineStep) + attunement
      result[key] = Math.min(curve.itemCap, Math.round(raw * 10_000) / 10_000)
    }
  } else {
    const bonuses = equipment.refinementBonuses
    for (const key of relicAttributes) result[key] = (base[key] ?? 0) * item.grade
    result.hp += historicalRank * bonuses.hpPerRank
    result.power += historicalRank * bonuses.powerPerRank
    result.defense += Math.floor(historicalRank / bonuses.ranksPerDefense)
  }

  for (const key of relicAttributes) result[key] = Math.round(result[key] * rankMultiplier * 100) / 100
  if (item.refinedAttribute) {
    result[item.refinedAttribute] += Math.max(1, Math.round(result[item.refinedAttribute] * balance.enhancement.polish.fraction))
  }
  if (item.enchantment) {
    const rate = item.enchantment
    result[rate] = Math.min(equipment.percentScaling[rate].itemCap,
      Math.round((result[rate] + balance.enhancement.enchant.bonuses[rate]) * 10_000) / 10_000)
  }
  for (const pin of item.pins) {
    const bonus: Bonuses = pins[pin]
    for (const key of relicAttributes) result[key] += bonus[key] ?? 0
    if (pin === 'pin-oath') result.affinity += equipment.affinity.perOathPin
  }
  return result
}
