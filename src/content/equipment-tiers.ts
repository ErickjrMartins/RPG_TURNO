import { balance } from './balance'

export type TierMaterialId = `tier-${number}-residue`
export type TierRelicId = `tier-${number}-weapon` | `tier-${number}-armor`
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
