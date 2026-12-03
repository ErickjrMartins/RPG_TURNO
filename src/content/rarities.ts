export const rarities = ['Comum', 'Incomum', 'Raro', 'Épico', 'Lendário', 'Mítico', 'Divino'] as const
export type Rarity = typeof rarities[number]

export function isRarity(value: unknown): value is Rarity {
  return rarities.some((rarity) => rarity === value)
}

export function rarityRank(rarity: Rarity): number {
  return rarities.indexOf(rarity)
}

export const equipmentRates = ['criticalChance', 'damageReduction', 'speedBonus'] as const
export type EquipmentRate = typeof equipmentRates[number]
export type EquipmentRates = Record<EquipmentRate, number>

export function isEquipmentRate(value: unknown): value is EquipmentRate {
  return equipmentRates.some((rate) => rate === value)
}

export const relicSetIds = ['alvor', 'limiar', 'vigilia', 'abismo'] as const
export type RelicSetId = typeof relicSetIds[number]
