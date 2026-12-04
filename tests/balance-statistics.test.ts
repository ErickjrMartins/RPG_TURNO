import { expect, it } from 'vitest'
import { balance } from '../src/content/balance'
import { rarities } from '../src/content/rarities'
import { simulateLoot, simulateStrengthening, simulateTarget } from './support/balance-random'

function expectBinomial(hits: number, trials: number, chance: number, label: string) {
  if (chance === 0 || chance === 1) {
    expect(hits, label).toBe(trials * chance)
    return
  }
  const standardDeviation = Math.sqrt(trials * chance * (1 - chance))
  expect(Math.abs(hits - trials * chance), label).toBeLessThan(6 * standardDeviation + 2)
}

it('verifica o drop bruto, todas as raridades condicionais e a frequência efetiva da proteção', { timeout: 40_000 }, () => {
  for (const run of simulateLoot()) {
    expect(run.samples).toBeGreaterThanOrEqual(100_000)
    expectBinomial(run.equipment, run.samples, run.odds.chance, run.label)
    for (const rarity of rarities) {
      const expected = run.odds.rarities.find((entry) => entry.rarity === rarity)?.probability ?? 0
      expectBinomial(run.counts[rarity], run.equipment, expected, `${run.label} / ${rarity}`)
    }
    // A garantia depende das falhas anteriores no sorteio. Use margem absoluta.
    expect(Math.abs(run.effectiveHits / run.samples - run.expectedEffective)).toBeLessThan(0.006)
    expect(run.missesMax).toBeLessThan(balance.loot.equipment.pityAfter)
  }
})

it('verifica as 15 taxas de fortalecimento e o custo da proteção por caminhos completos', { timeout: 40_000 }, () => {
  for (const rank of simulateStrengthening()) {
    expect(rank.samples).toBeGreaterThanOrEqual(100_000)
    expectBinomial(rank.hitsOnFirst, rank.samples, rank.expectedFirst, `+${rank.rank}`)
    expect(rank.hitsByAttempt.reduce((sum, hits) => sum + hits, 0)).toBe(rank.samples)
    expect(rank.attemptsMax).toBeLessThanOrEqual(balance.enhancement.refine.pity.guaranteeAfter + 1)
    expect(Math.abs(rank.observedAttempts - rank.expectedAttempts)).toBeLessThan(0.025)
    expect(Math.abs(rank.observedCredits - rank.expectedCredits)).toBeLessThan(0.4)
  }
})

it('mantém a encomenda como limite para obter uma arma específica, mesmo quando o saque não ajuda', () => {
  for (const result of [simulateTarget('hard', 'Raro'), simulateTarget('nightmare', 'Épico'), simulateTarget('abyssal', 'Lendário')]) {
    expect(result.median).toBeLessThanOrEqual(result.guaranteed)
    expect(result.p90).toBeLessThanOrEqual(result.guaranteed)
    expect(result.commissionShare).toBeGreaterThan(0)
  }
})
