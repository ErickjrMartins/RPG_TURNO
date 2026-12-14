import { craftingDetails, recipeFor } from './crafting'
import type { Profile } from './profile'
import type { Relic } from './relicary'

export const firstForgeModel = 'ash-mantle'
export const firstForgeZone = 'watch'
export const firstForgeReward = 'mission:first-forge'

export function isFirstForgePiece(item: Relic): boolean {
  return item.id === firstForgeModel && item.edition?.source === 'craft'
}

export function firstForgePiece(profile: Profile): Relic | undefined {
  return profile.relicary.relics.find(isFirstForgePiece)
}

export function firstForgeOpen(profile: Profile): boolean {
  return profile.completed.includes('gate') && !profile.campaign.zones[firstForgeZone]?.clears
    && !!recipeFor(firstForgeModel, 'standard')
}

export function firstForgeSupplies(profile: Profile) {
  return Object.fromEntries(craftingDetails(profile, firstForgeModel).materials
    .filter(({ missing }) => missing > 0)
    .map(({ id, missing }) => [id, missing]))
}
