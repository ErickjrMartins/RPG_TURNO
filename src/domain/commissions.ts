import { balance } from '../content/balance'
import { dungeonDifficultyNames, type DungeonDifficulty } from '../content/dungeon-modes'
import { dungeonModeKey, dungeonRoute } from '../content/dungeons'
import { tierExtraPieces } from '../content/equipment-tiers'
import { relicSpec, type RelicId } from '../content/relics'
import { finishForgeOrder } from './crafting'
import { dungeonBlock } from './dungeons'
import type { Profile } from './profile'
import { addStock, relicSpace } from './relicary'

export function commissionOffers(profile: Profile, tierId: number, difficulty: DungeonDifficulty) {
  const route = dungeonRoute(tierId)
  if (!route || (tierId === 1 && difficulty !== 'normal')) return []
  const { commissions, advancedTier } = balance.progression
  const { rarity, cost: base } = commissions.modes[difficulty]
  const tier = route.tier
  const models: RelicId[] = [...(tier.id === 1 ? ['veil-edge', 'ash-mantle'] as const : [tier.weapon, tier.armor]), ...tierExtraPieces(tier.id).map(({ id }) => id)]
  const { seals, firstSeals } = balance.dungeons.difficulties[difficulty]
  const cleared = !!profile.campaign.dungeons?.[dungeonModeKey(tierId, difficulty)]?.clears
  const available = profile.relicary.stock[route.materialId] ?? 0
  const scale = 1 + Math.max(0, tierId - advancedTier + 1) * commissions.advancedTierStep
  const restriction = profile.pending ? 'Conclua o encontro atual.' : dungeonBlock(profile, tierId, difficulty)
    ?? (!cleared ? `Vença uma vez no modo ${dungeonDifficultyNames[difficulty]}.` : undefined)
    ?? (relicSpace(profile.relicary).free === 0 ? 'Libere espaço para a peça.' : undefined)
  return models.map((id) => {
    const spec = relicSpec(id)
    const cost = Math.ceil((tier.id === 1 ? commissions.starterCost : base) * scale
      * (spec.category === 'accessory' ? commissions.accessoryFactor : 1))
    const wins = Math.max(Number(!cleared), Math.ceil((cost - available - (cleared ? 0 : firstSeals)) / seals))
    return { id, name: spec.name, rarity, cost, available, wins, materialId: route.materialId,
      restriction: restriction ?? (available < cost ? 'Selos insuficientes.' : undefined) }
  })
}

export function fulfillCommission(profile: Profile, tier: number, difficulty: DungeonDifficulty, id: RelicId): Profile {
  const offer = commissionOffers(profile, tier, difficulty).find((item) => item.id === id)
  if (!offer) throw new Error('Encomenda indisponível.')
  if (offer.restriction) throw new Error(offer.restriction)
  const relicary = addStock(profile.relicary, { [offer.materialId]: -offer.cost })
  return finishForgeOrder({ ...profile, relicary }, id, 1, offer.rarity, 'commission')
}

export function pinCommission(profile: Profile, tier: number, difficulty: DungeonDifficulty, item: RelicId): Profile {
  if (profile.pending || !commissionOffers(profile, tier, difficulty).some(({ id }) => id === item)) {
    throw new Error('Encomenda indisponível.')
  }
  return { ...profile, gearGoal: { tier, difficulty, item } }
}
