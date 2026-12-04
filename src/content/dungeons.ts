import { balance } from './balance'
import { equipmentTier } from './equipment-tiers'
import type { DungeonDifficulty } from './dungeon-modes'

export type DungeonMaterialId = `dungeon-${number}-seal`
export type DungeonProgressKey = `${number}:${DungeonDifficulty}`

export const dungeonRoutes = balance.dungeons.routes.map((route, index) => ({
  ...route, tier: equipmentTier(index + 1)!, materialId: `dungeon-${index + 1}-seal` as const,
}))

export function dungeonRoute(tier: number | undefined) {
  return tier !== undefined && Number.isSafeInteger(tier) ? dungeonRoutes[tier - 1] : undefined
}

export function dungeonModeKey(tier: number, mode: DungeonDifficulty): DungeonProgressKey {
  return `${tier}:${mode}`
}

export function dungeonLevel(tierId: number, mode: DungeonDifficulty): number {
  const tier = equipmentTier(tierId)!
  const base = tierId === 1 ? balance.dungeons.recruitLevel : tier.minLevel
  return Math.min(tier.maxLevel, base + balance.dungeons.difficulties[mode].levelOffset)
}
