import { balance } from '../content/balance'
import { dungeonDifficulties, dungeonDifficultyNames, isDungeonDifficulty, type DungeonDifficulty } from '../content/dungeon-modes'
import { dungeonLevel, dungeonModeKey, dungeonRoute } from '../content/dungeons'
import { materialSpec, type StockId } from '../content/materials'
import { enemyXpMultiplier, gainExperience, levelFor, xpAtLevel } from './experience'
import type { Attempt, Profile } from './profile'
import { addStock } from './relicary'

type DungeonAttempt = Pick<Attempt, 'encounter' | 'tier' | 'difficulty'>

export function dungeonSelection(attempt: DungeonAttempt) {
  const route = dungeonRoute(attempt.tier)
  const difficulty = attempt.difficulty
  if (!route || !isDungeonDifficulty(difficulty) || route.zone !== attempt.encounter) return undefined
  return { route, difficulty, rules: balance.dungeons.difficulties[difficulty], level: dungeonLevel(route.tier.id, difficulty) }
}

export function dungeonBlock(profile: Profile, tier: number, difficulty: DungeonDifficulty): string | undefined {
  const route = dungeonRoute(tier)
  if (!route) return 'Masmorra indisponível.'
  if (!profile.completed.includes('gate')) return 'Conclua o Bloqueio da Linha 7.'
  if (levelFor(profile.hero.xp) < route.tier.minLevel) return `Requer nível ${route.tier.minLevel}.`
  const previous = dungeonDifficulties[dungeonDifficulties.indexOf(difficulty) - 1]
  if (previous && !profile.campaign.dungeons?.[dungeonModeKey(tier, previous)]?.clears) return `Conclua no modo ${dungeonDifficultyNames[previous]}.`
}

export function dungeonRewardQuote(profile: Profile, attempt: DungeonAttempt) {
  const selected = dungeonSelection(attempt)
  if (!selected) return undefined
  const { route, rules, level, difficulty } = selected
  const tier = route.tier.id
  const progress = dungeonModeKey(tier, difficulty)
  const history = profile.campaign.dungeons?.[progress]
  const first = !history?.clears
  const heroLevel = levelFor(profile.hero.xp)
  const { firstClearXpShare, advancedTier, advancedXpFactor } = balance.progression
  const xpLevel = Math.min(Math.max(heroLevel, route.tier.minLevel), route.tier.maxLevel, balance.experience.hero.maxLevel - 1)
  const xpRange = xpAtLevel(xpLevel + 1) - xpAtLevel(xpLevel)
  const share = (rules.xpShare + (first ? firstClearXpShare : 0)) * (tier >= advancedTier ? advancedXpFactor : 1)
  const xp = gainExperience(profile.hero.xp, Math.floor(xpRange * share * enemyXpMultiplier(heroLevel, level))) - profile.hero.xp
  const { baseGold, goldPerTier } = balance.dungeons
  const gold = Math.floor((baseGold + (tier - 1) * goldPerTier) * rules.rewardScale)
  const stock: Partial<Record<StockId, number>> = { [route.materialId]: rules.seals + (first ? rules.firstSeals : 0) }
  if (tier > 1) stock[route.tier.materialId] = rules.residue
  else stock.ash = rules.residue
  return { ...selected, progress, history, first, xp, gold, supplies: rules.supplies, stock }
}

export function dungeonExchangePlan(profile: Profile, tier: number) {
  const route = dungeonRoute(tier)
  if (!route) return undefined
  const cost = balance.dungeons.exchangeCost
  const output: StockId = tier > 1 ? route.tier.materialId : 'refinement-stone'
  const available = profile.relicary.stock[route.materialId] ?? 0
  const blocked = profile.pending || !profile.completed.includes('gate') || available < cost
  return { route, cost, output, available, blocked }
}

export function exchangeDungeonSeal(profile: Profile, tier: number) {
  const plan = dungeonExchangePlan(profile, tier)
  if (!plan || plan.blocked) throw new Error('A troca exige selos suficientes e a base livre.')
  return {
    profile: { ...profile, relicary: addStock(profile.relicary, { [plan.route.materialId]: -plan.cost, [plan.output]: 1 }) },
    message: `Recebido: 1 × ${materialSpec(plan.output).name}.`,
  }
}
