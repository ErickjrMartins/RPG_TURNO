import { balance } from '../content/balance'
import type { TroopId } from '../content/adventure'
import type { ClassId } from '../content/classes'
import type { EquipmentRate, Rarity } from '../content/rarities'
import { equipmentRateKeys, pins, relicSpec, type Bonuses, type EquipmentRates } from '../content/relics'
import type { Relic } from './relicary'

const equipment = balance.equipment
const recipes = new Map(balance.crafting.recipes?.map((recipe) => [recipe.outputId, recipe]))
const flatKeys = ['hp', 'power', 'defense', 'precision', 'resistance'] as const

export type EquipmentSource = keyof typeof equipment.acquisitionLevels
export type EquipmentOwner = 'hero' | TroopId
export interface EquipmentEdition {
  source: EquipmentSource
  level: number
  rarity?: Rarity
  attunement?: EquipmentRate
  boundTo?: EquipmentOwner
}

export type GearWearer = { owner: 'hero'; classId: ClassId; level: number } | { owner: TroopId; level: number }

export function equipmentEdition(source: EquipmentSource, rarity?: Rarity): EquipmentEdition {
  return { source, level: equipment.acquisitionLevels[source], ...(rarity ? { rarity } : {}) }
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
  const extra = item.edition ? equipment.rarities[rarityFor(item)].extraSockets : 0
  return item.grade + balance.enhancement.pinSlotsAboveGrade + extra
}

export function equipmentDetails(item: Relic) {
  const spec = relicSpec(item.id)
  return {
    ...spec,
    rarity: rarityFor(item),
    key: item.key,
    requiredLevel: item.edition?.level ?? 1,
    tier: item.grade,
    strengthening: item.refine,
    gemSlots: gemSlotsFor(item),
    recipe: recipes.get(item.id),
    source: item.edition?.source ?? ('legacy' as const),
    binding: item.edition ? spec.binding : ('free' as const),
    boundTo: item.edition?.boundTo,
  }
}

export function equipmentBonuses(item: Relic): Required<Bonuses> & EquipmentRates & { affinity: number } {
  const spec = relicSpec(item.id)
  const base = { ...spec.primary, ...spec.secondary }
  const result = { hp: 0, power: 0, defense: 0, precision: 0, resistance: 0, criticalChance: 0, damageReduction: 0, speedBonus: 0,
    affinity: item.grade >= equipment.affinity.minGrade ? spec.special.affinity ?? 0 : 0 }

  if (item.edition) {
    const { levelStep, refineBase, maxMultiplier, maxItemLevel } = equipment.flatScaling
    const levels = Math.min(item.edition.level, maxItemLevel) - 1
    const tier = equipment.tierMultipliers[item.grade - balance.enhancement.grade.min]!
    const multiplier = Math.min(maxMultiplier, (1 + levelStep * levels) * equipment.rarities[rarityFor(item)].multiplier * tier * refineBase ** item.refine)
    for (const key of flatKeys) result[key] = Math.round((base[key] ?? 0) * multiplier)
    for (const key of equipmentRateKeys) {
      const curve = equipment.percentScaling[key]
      const attunement = item.edition.attunement === key ? equipment.attunementBonuses[key] : 0
      const raw = (spec.special[key] ?? 0) * (1 + levels * curve.levelStep + item.refine * curve.refineStep) + attunement
      result[key] = Math.min(curve.itemCap, Math.round(raw * 10_000) / 10_000)
    }
  } else {
    const bonuses = equipment.refinementBonuses
    for (const key of flatKeys) result[key] = (base[key] ?? 0) * item.grade
    result.hp += item.refine * bonuses.hpPerRank
    result.power += item.refine * bonuses.powerPerRank
    result.defense += Math.floor(item.refine / bonuses.ranksPerDefense)
  }

  for (const pin of item.pins) {
    const bonus: Bonuses = pins[pin]
    for (const key of flatKeys) result[key] += bonus[key] ?? 0
    if (pin === 'pin-oath') result.affinity += equipment.affinity.perOathPin
  }
  return result
}
