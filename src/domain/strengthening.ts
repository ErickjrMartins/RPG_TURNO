import { balance } from '../content/balance'
import { materialSpec } from '../content/relics'
import { equipmentBonuses } from './equipment-scaling'
import type { Profile } from './profile'
import { addStock, findRelic, type Relic } from './relicary'

export function strengtheningCosts(rank: number, failures = 0) {
  const config = balance.enhancement.refine
  const baseChance = config.successByRank[rank - 1]
  if (baseChance === undefined) throw new Error('Grau de fortalecimento indisponível.')
  const chanceAt = (misses: number) => misses >= config.pity.guaranteeAfter
    ? 1 : Math.min(1, baseChance + misses * config.pity.chancePerFailure)
  let attempts = 1
  let reachNext = 1
  for (let misses = failures; misses < config.pity.guaranteeAfter; misses++) {
    reachNext *= 1 - chanceAt(misses)
    if (!reachNext) break
    attempts += reachNext
  }
  const ash = config.baseAsh + (rank - 1) * config.ashPerRank
  const credits = config.baseCredits + (rank - 1) * config.creditsPerRank
  const catalyst = config.ichor
  return {
    baseChance, chance: chanceAt(failures), attempts, ash, credits, catalyst,
    average: { ash: ash * attempts, credits: credits * attempts, catalyst: catalyst * attempts },
  }
}

export function strengtheningDetails(profile: Profile, item: Relic) {
  if (item.refine >= balance.enhancement.refine.maxRank) return undefined
  const failures = item.strengtheningFailures ?? 0
  const costs = strengtheningCosts(item.refine + 1, failures)
  const stock = profile.relicary.stock
  const stones = Math.min(Math.max(0, costs.catalyst - (stock.ichor ?? 0)), stock['refinement-stone'] ?? 0)
  const cost = { ash: costs.ash, ichor: costs.catalyst - stones, 'refinement-stone': stones }
  const materials = (Object.keys(cost) as (keyof typeof cost)[]).filter((id) => cost[id] > 0)
    .map((id) => ({ id, name: materialSpec(id).name, amount: cost[id], available: stock[id] ?? 0 }))
  const next = {
    ...item, refine: item.refine + 1, strengtheningStart: item.strengtheningStart ?? item.refine, strengtheningFailures: undefined,
  }
  const shortfall = materials.find(({ amount, available }) => available < amount)
  const restriction = profile.pending ? 'Fortaleça equipamentos na base.'
    : profile.gold < costs.credits ? 'Créditos insuficientes.'
      : shortfall ? `Material insuficiente: ${shortfall.name}.` : undefined
  return { ...costs, next, materials, failures, restriction, before: equipmentBonuses(item), after: equipmentBonuses(next) }
}

export function strengthenRelic(profile: Profile, key: string, roll: () => number) {
  const item = findRelic(profile.relicary, key)
  const plan = strengtheningDetails(profile, item)
  if (!plan) throw new Error('Fortalecimento máximo.')
  if (plan.restriction) throw new Error(plan.restriction)
  const sample = roll()
  if (!Number.isFinite(sample) || sample < 0 || sample >= 1) throw new Error('Sorteio de fortalecimento inválido.')
  const success = sample < plan.chance
  const next = success ? plan.next : { ...item, strengtheningFailures: plan.failures + 1 }
  const charged = addStock(profile.relicary, Object.fromEntries(plan.materials.map(({ id, amount }) => [id, -amount])))
  return {
    success, rank: next.refine,
    profile: {
      ...profile, gold: profile.gold - plan.credits,
      relicary: { ...charged, relics: charged.relics.map((entry) => entry.key === key ? next : entry) },
    },
  }
}
