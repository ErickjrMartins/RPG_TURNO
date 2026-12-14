import { balance } from '../content/balance'
import { zones, zonesIds, type ZoneId } from '../content/campaign'
import { dungeonRoutes } from '../content/dungeons'
import { advancedTiers, tierChallengeZone } from '../content/equipment-tiers'
import type { StockId } from '../content/materials'
import { repeatableExpeditionAwards, tierChallengeBlock, zoneUnlocked } from './campaign'
import { dungeonBlock, dungeonRewardQuote } from './dungeons'
import { levelFor } from './experience'
import { battleLootTables, stockOdds } from './loot'
import type { Profile } from './profile'

type ExpeditionChoice = Parameters<typeof battleLootTables>[0]
type Selection = ExpeditionChoice & { encounter: ZoneId }
export interface MaterialSource {
  key: string
  selection: Selection
  name: string
  blocked?: string
}

export function expeditionMaterials(profile: Profile, selection: Selection, heroLevel = levelFor(profile.hero.xp)): Set<StockId> {
  const { encounter, tier, challenge, difficulty } = selection
  const items = new Set(stockOdds(battleLootTables(selection), heroLevel).map(({ item }) => item))
  const signature = balance.crafting.signature
  if (tier === signature.tier && !profile.relicary.stock[signature.blueprint]) items.add(signature.blueprint)
  if (difficulty) {
    const quote = dungeonRewardQuote(profile, selection)
    if (quote) for (const item of Object.keys(quote.stock) as StockId[]) items.add(item)
    return items
  }
  for (const award of repeatableExpeditionAwards(encounter, !!challenge, tier)) items.add(award.item)
  if (encounter !== 'nest' && !profile.campaign.zones[encounter]?.clears) {
    for (const [item, amount] of Object.entries(balance.loot.firstClear)) if (amount > 0) items.add(item as StockId)
  }
  if (zones[encounter].rate + (challenge ? balance.loot.challengeBonus : 0) > 0) {
    if (balance.loot.voidShare > 0) items.add('core-void')
    if (balance.loot.voidShare < 1) items.add('core-pest')
  }
  if (balance.dungeonRewards.expeditionEvent.threads > 0) items.add('profaned-thread')
  return items
}

export function materialExpeditions(profile: Profile, item: StockId): MaterialSource[] {
  const heroLevel = levelFor(profile.hero.xp)
  const sources: MaterialSource[] = []
  const add = (selection: Selection, name: string, blocked?: string) => {
    const { encounter, tier, challenge, difficulty } = selection
    if (!expeditionMaterials(profile, selection, Infinity).has(item)) return false
    if (!blocked && !expeditionMaterials(profile, selection, heroLevel).has(item)) {
      const levels = stockOdds(battleLootTables(selection), Infinity).filter((row) => row.item === item).map(({ minHero }) => minHero)
      blocked = `Material disponível a partir do nível ${Math.min(...levels)}.`
    }
    sources.push({ key: `${encounter}:${tier ?? 0}:${difficulty ?? (challenge ? 'challenge' : 'normal')}`, selection, name, blocked })
    return true
  }

  for (const encounter of zonesIds) {
    const blocked = zoneUnlocked(profile, encounter) ? undefined : 'Desbloqueie este local pela campanha.'
    const found = add({ encounter }, zones[encounter].name, blocked)
    if (!found) add({ encounter, challenge: true }, `${zones[encounter].name} · Romper Selo`, blocked)
  }
  for (const tier of advancedTiers) {
    add({ encounter: tierChallengeZone, challenge: true, tier: tier.id }, `Desafio ${tier.label} · ${zones[tierChallengeZone].name}`, tierChallengeBlock(profile, tier.id))
  }
  for (const route of dungeonRoutes) {
    add({ encounter: route.zone, tier: route.tier.id, difficulty: 'normal' }, `Masmorra T${route.tier.id} · ${route.name}`, dungeonBlock(profile, route.tier.id, 'normal'))
  }
  return sources.sort((left, right) => Number(!!left.blocked) - Number(!!right.blocked))
}
