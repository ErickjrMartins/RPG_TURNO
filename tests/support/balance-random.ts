import { balance } from '../../src/content/balance'
import { dungeonRoute } from '../../src/content/dungeons'
import { rarities, rarityRank, type Rarity } from '../../src/content/rarities'
import { dungeonSelection } from '../../src/domain/dungeons'
import { dungeonGearOdds, gearOdds, rollDungeonEquipment, rollEquipment } from '../../src/domain/loot'
import { newProfile } from '../../src/domain/profile'
import { addRelic, addStock } from '../../src/domain/relicary'
import { strengtheningCosts, strengthenRelic } from '../../src/domain/strengthening'

export const rootSeed = 0x4155524f

export function randomStream(seed: number) {
  let state = seed >>> 0
  return () => {
    state = (state + 0x6d2b79f5) >>> 0
    let value = Math.imul(state ^ (state >>> 15), state | 1)
    value ^= value + Math.imul(value ^ (value >>> 7), value | 61)
    return (value ^ (value >>> 14)) >>> 0
  }
}

export function mean(values: readonly number[]) { return values.reduce((sum, value) => sum + value, 0) / values.length }

export function quantile(values: readonly number[], probability: number) {
  const sorted = [...values].sort((a, b) => a - b)
  return sorted[Math.max(0, Math.ceil(sorted.length * probability) - 1)]
}

type DropOdds = { chance: number; rarities: readonly { rarity: Rarity; probability: number }[] }

function lootRun(label: string, samples: number, seed: number, odds: DropOdds, draw: (seed: number, misses: number) => Rarity | undefined) {
  const rng = randomStream(seed)
  const counts = Object.fromEntries(rarities.map((rarity) => [rarity, 0])) as Record<Rarity, number>
  let equipment = 0
  for (let sample = 0; sample < samples; sample++) {
    const rarity = draw(rng(), 0)
    if (!rarity) continue
    counts[rarity]++
    equipment++
  }
  const pity = balance.loot.equipment.pityAfter
  let expectedDelay = 0
  for (let attempt = 0; attempt < pity; attempt++) expectedDelay += (1 - odds.chance) ** attempt
  let misses = 0
  let missesMax = 0
  let effectiveHits = 0
  for (let sample = 0; sample < samples; sample++) {
    if (draw(rng(), misses)) {
      effectiveHits++
      misses = 0
    } else missesMax = Math.max(missesMax, ++misses)
  }
  return { label, samples, counts, equipment, odds, effectiveHits, missesMax, expectedEffective: pity ? 1 / expectedDelay : odds.chance }
}

export function simulateLoot() {
  const abyssal = dungeonSelection({ encounter: 'observatory', tier: 10, difficulty: 'abyssal' })!
  return [
    lootRun('Posto inicial', 150_000, rootSeed ^ 0x1234, gearOdds('watch', 2, false, undefined, 0),
      (seed, misses) => rollEquipment({ id: 1, encounter: 'watch', seed }, 'watch', 2, 1, misses)?.rarity),
    lootRun('Observatório com todas as raridades', 500_000, rootSeed ^ 0x2345, gearOdds('observatory', 9, true, undefined, 0),
      (seed, misses) => rollEquipment({ id: 1, encounter: 'observatory', seed, challenge: true }, 'observatory', 9, 1, misses)?.rarity),
    lootRun('Masmorra T10 Abissal', 500_000, rootSeed ^ 0x3456, dungeonGearOdds(abyssal, 96, 0),
      (seed, misses) => rollDungeonEquipment(abyssal, seed, 96, misses)?.rarity),
  ]
}

export function simulateStrengthening(samples = 100_000) {
  const blank = newProfile('Amostra', 'warrior', 'feminine')
  const relicary = addStock(addRelic(blank.relicary, 'veil-edge'), { ash: 10_000, ichor: 10_000 })
  const item = relicary.relics[0]!
  return balance.enhancement.refine.successByRank.map((_, index) => {
    const plan = strengtheningCosts(index + 1)
    const rng = randomStream(rootSeed ^ Math.imul(index + 1, 0x152893))
    const start = { ...blank, gold: 10_000, relicary: { ...relicary, relics: [{ ...item, refine: index }] } }
    let hitsOnFirst = 0
    let totalAttempts = 0
    let netCredits = 0
    let attemptsMax = 0
    const hitsByAttempt = Array.from({ length: balance.enhancement.refine.pity.guaranteeAfter + 1 }, () => 0)
    for (let sample = 0; sample < samples; sample++) {
      let profile = start
      let attempts = 0
      for (let step = 1; step <= hitsByAttempt.length; step++) {
        const result = strengthenRelic(profile, item.key, () => rng() / 0x100000000)
        profile = result.profile
        if (!result.success) continue
        attempts = step
        hitsByAttempt[step - 1]!++
        break
      }
      if (!attempts) throw new Error('A proteção contra azar falhou.')
      hitsOnFirst += Number(attempts === 1)
      attemptsMax = Math.max(attemptsMax, attempts)
      totalAttempts += attempts
      netCredits += start.gold - profile.gold
    }
    return { rank: index + 1, samples, expectedFirst: plan.baseChance, expectedCredits: plan.average.credits, expectedAttempts: plan.attempts,
      hitsOnFirst, attemptsMax, hitsByAttempt, observedAttempts: totalAttempts / samples, observedCredits: netCredits / samples }
  })
}

export function simulateTarget(difficulty: 'hard' | 'nightmare' | 'abyssal', rarity: Rarity, samples = 4096) {
  const { zone, tier } = dungeonRoute(2)!
  const dungeon = dungeonSelection({ encounter: zone, tier: 2, difficulty })!
  const cost = balance.progression.commissions.modes[difficulty].cost
  // Entrar no modo com zero selos dos anteriores, com a primeira vitória ainda disponível.
  const guaranteed = Math.max(1, Math.ceil((cost - dungeon.rules.firstSeals) / dungeon.rules.seals))
  const rng = randomStream(rootSeed ^ Math.imul(rarityRank(rarity), 0x6e89))
  const cap = balance.loot.equipment.pityAfter - 1
  const results = Array.from({ length: samples }, () => {
    let misses = 0
    for (let run = 1; run <= guaranteed; run++) {
      const item = rollDungeonEquipment(dungeon, rng(), dungeon.level, misses)
      if (item?.item === tier.weapon && rarityRank(item.rarity) >= rarityRank(rarity)) return { wins: run, dropped: true }
      misses = item ? 0 : Math.min(cap, misses + 1)
    }
    return { wins: guaranteed, dropped: false }
  })
  const wins = results.map((entry) => entry.wins)
  return { difficulty, rarity, samples, guaranteed, average: mean(wins), median: quantile(wins, 0.5)!, p90: quantile(wins, 0.9)!,
    commissionShare: results.filter((entry) => !entry.dropped).length / samples }
}
