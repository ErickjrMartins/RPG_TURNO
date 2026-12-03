import { balance } from './balance'

export type TierMaterialId = `tier-${number}-residue`
export const tierArmorParts = ['gloves', 'boots'] as const
export const tierAccessoryParts = ['rosary', 'ring', 'ring-alt', 'talisman'] as const
export type TierExtraPart = (typeof tierArmorParts | typeof tierAccessoryParts)[number]
export type TierRelicId = `tier-${number}-${'weapon' | 'armor' | TierExtraPart}`

export function tierExtraPieces(id: number) {
  const parts = id === 1 ? tierArmorParts : [...tierArmorParts, ...tierAccessoryParts]
  return parts.map((part) => ({ part, id: `tier-${id}-${part}` as const }))
}
export type TierSetId = `tier-${number}`

export const equipmentTiers = balance.equipment.tiers.map((entry, index) => {
  const id = index + 1
  return {
    ...entry, id,
    label: `T${id} · ${entry.name}`,
    materialId: `tier-${id}-residue` as const,
    setId: `tier-${id}` as const,
    weapon: `tier-${id}-weapon` as const,
    armor: `tier-${id}-armor` as const,
  }
})

export const advancedTiers = equipmentTiers.slice(1)
export const tierChallengeZone = balance.experience.rewards.scalingChallenge.zone

export function equipmentTier(id: number) {
  return Number.isSafeInteger(id) ? equipmentTiers[id - 1] : undefined
}
