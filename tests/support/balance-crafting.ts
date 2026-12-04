import { encounters } from '../../src/content/adventure'
import { equipmentTier, tierChallengeZone } from '../../src/content/equipment-tiers'
import type { StockId } from '../../src/content/materials'
import { repeatableExpeditionAwards } from '../../src/domain/campaign'
import { craftingDetails, type CraftMethod } from '../../src/domain/crafting'
import { grantCredits } from '../../src/domain/economy'
import { xpAtLevel } from '../../src/domain/experience'
import { battleLootTables, rollStock } from '../../src/domain/loot'
import { newProfile } from '../../src/domain/profile'
import { mean, quantile, randomStream, rootSeed } from './balance-random'

export function simulateCrafting(samples = 1024) {
  const scenarios = [
    { tier: 2, method: 'standard' }, { tier: 4, method: 'signature' }, { tier: 4, method: 'regional' },
    { tier: 10, method: 'standard' }, { tier: 10, method: 'regional' },
  ] as const satisfies readonly { tier: number; method: CraftMethod }[]
  const now = Date.UTC(2026, 11, 4, 12)
  return scenarios.map(({ tier: levelTier, method }) => {
    const tier = equipmentTier(levelTier)!
    const blank = newProfile('Forja', 'warrior', 'feminine')
    const profile = { ...blank, hero: { ...blank.hero, xp: xpAtLevel(tier.minLevel) } }
    const targets = method === 'signature' ? [tier.weapon] : [tier.weapon, tier.armor]
    const quotes = targets.map((id) => craftingDetails(profile, id, method))
    const neededCredits = quotes.reduce((total, { recipe }) => total + recipe!.credits, 0)
    const needed: Partial<Record<StockId, number>> = {}
    for (const { materials } of quotes) for (const { id, amount } of materials) needed[id] = (needed[id] ?? 0) + amount
    const requirements = Object.entries(needed) as [StockId, number][]
    const route = { encounter: tierChallengeZone, challenge: true, tier: tier.id } as const
    const tables = battleLootTables(route)
    const guarantees = repeatableExpeditionAwards(tierChallengeZone, true, tier.id)
    const rng = randomStream(rootSeed ^ (tier.id << 8))
    const completed: number[] = []
    for (let sample = 0; sample < samples; sample++) {
      let funds = profile
      const stock: Partial<Record<StockId, number>> = {}
      for (let win = 1; win <= 80; win++) {
        funds = grantCredits(funds, encounters[tierChallengeZone].reward.gold, now, 'repeat')
        for (const { item, amount } of [...guarantees, ...rollStock(tables, rng(), 1, tier.minLevel)]) stock[item] = (stock[item] ?? 0) + amount
        if (funds.gold >= neededCredits && requirements.every(([id, amount]) => (stock[id] ?? 0) >= amount)) {
          completed.push(win)
          break
        }
      }
    }
    return { tier: tier.id, method, samples, credits: neededCredits, requirements, completed: completed.length,
      average: mean(completed), median: quantile(completed, 0.5), p90: quantile(completed, 0.9) }
  })
}
