import 'fake-indexeddb/auto'
import { expect, it } from 'vitest'
import { balance, parseBalanceConfig } from '../src/content/balance'
import { dungeonDifficulties, type DungeonDifficulty } from '../src/content/dungeon-modes'
import { dungeonRoute } from '../src/content/dungeons'
import { commissionOffers, fulfillCommission } from '../src/domain/commissions'
import { dungeonRewardQuote } from '../src/domain/dungeons'
import { levelFor, xpAtLevel } from '../src/domain/experience'
import { saleDetails } from '../src/domain/merchant'
import { decodeProfile, newProfile, settleAttempt, startAttempt, type Profile } from '../src/domain/profile'
import { createRelic } from '../src/domain/relicary'
import { SaveRepository } from '../src/persistence/save'

const now = Date.UTC(2026, 11, 4)

function hero(level: number): Profile {
  const profile = newProfile('Iara', 'warrior', 'feminine')
  return { ...profile, completed: ['ruins', 'gate'], hero: { ...profile.hero, xp: xpAtLevel(level) } }
}

function win(profile: Profile, tier: number, difficulty: DungeonDifficulty) {
  const { zone } = dungeonRoute(tier)!
  const pending = startAttempt(profile, zone, profile.nextAttempt, { tier, difficulty })
  return settleAttempt(pending, pending.pending!, 'victory', now)
}

it('entrega avanço explícito de encomenda em cada vitória e consome os selos do equipamento escolhido', () => {
  let profile = hero(2)
  const initial = commissionOffers(profile, 1, 'normal')[0]!
  expect(initial).toMatchObject({ available: 0, cost: 18, wins: 8, rarity: 'Incomum' })
  expect(initial.restriction).toContain('Vença uma vez')
  expect(commissionOffers(profile, 1, 'abyssal')).toEqual([])
  expect(() => fulfillCommission(profile, 1, 'normal', 'tier-2-armor')).toThrow('Encomenda indisponível')
  let sawVictoryWithoutGear = false
  for (let remaining = initial.wins - 1; remaining >= 0; remaining--) {
    profile = win(profile, 1, 'normal')
    sawVictoryWithoutGear ||= profile.campaign.last?.spoils[0]?.relic === null
    expect(commissionOffers(profile, 1, 'normal')[0]?.wins).toBe(remaining)
  }
  expect(sawVictoryWithoutGear).toBe(true)
  const bought = fulfillCommission(profile, 1, 'normal', 'ash-mantle')
  expect(bought.relicary.stock['dungeon-1-seal']).toBe(1)
  const piece = bought.relicary.relics.at(-1)!
  expect(piece).toMatchObject({ id: 'ash-mantle', edition: { source: 'commission', rarity: 'Incomum' } })
  expect(saleDetails(bought, piece, now).price).toBe(0)
  expect(bought.gold).toBe(profile.gold)
  expect(decodeProfile(JSON.parse(JSON.stringify(bought)))).toEqual(bought)
  expect(() => fulfillCommission(bought, 1, 'normal', 'ash-mantle')).toThrow('Selos insuficientes')
})

it('exige vencer a dificuldade do equipamento e ajusta custo por slot e tier', () => {
  const before = { ...hero(10), relicary: { ...hero(10).relicary, stock: { 'dungeon-2-seal': 1200 } } }
  expect(() => fulfillCommission(before, 2, 'hard', 'tier-2-weapon')).toThrow('Conclua no modo Normal')
  const afterNormal = win(before, 2, 'normal')
  expect(() => fulfillCommission(afterNormal, 2, 'hard', 'tier-2-weapon')).toThrow('Vença uma vez no modo Difícil')
  let profile = afterNormal
  for (const difficulty of dungeonDifficulties.slice(1)) {
    profile = win(profile, 2, difficulty)
    const offers = commissionOffers(profile, 2, difficulty)
    const blade = offers[0]!
    expect(offers).toHaveLength(8)
    expect(offers.find(({ id }) => id === 'tier-2-ring')!.cost).toBeLessThan(blade.cost)
    expect(commissionOffers(hero(90), 10, difficulty)[0]!.cost).toBeGreaterThan(blade.cost)
    const ordered = fulfillCommission(profile, 2, difficulty, blade.id)
    expect(ordered.relicary.relics.at(-1)?.edition?.rarity).toBe(balance.progression.commissions.modes[difficulty].rarity)
    expect(ordered.relicary.stock['dungeon-2-seal']).toBe(profile.relicary.stock['dungeon-2-seal']! - blade.cost)
  }
  const pieces = Array.from({ length: profile.relicary.capacity }, (_, index) => createRelic('veil-edge', `stock-${index}`))
  const full = { ...profile, relicary: { ...profile.relicary, relics: pieces } }
  expect(() => fulfillCommission(full, 2, 'abyssal', 'tier-2-weapon')).toThrow('Libere espaço')
})

it('encurta o trecho até o próximo tier e mantém bônus por primeira vitória e penalidade por diferença de nível', () => {
  let profile = hero(10)
  const { zone } = dungeonRoute(2)!
  const attempt = { encounter: zone, tier: 2, difficulty: 'normal' as const }
  const first = dungeonRewardQuote(profile, attempt)!
  const cleared = win(profile, 2, 'normal')
  expect(dungeonRewardQuote(cleared, attempt)!.xp).toBeLessThan(first.xp)
  expect(dungeonRewardQuote(hero(70), attempt)!.xp).toBe(0)
  expect(dungeonRewardQuote(hero(100), { encounter: dungeonRoute(10)!.zone, tier: 10, difficulty: 'abyssal' })!.xp).toBe(0)
  for (const difficulty of dungeonDifficulties) profile = win(profile, 2, difficulty)
  let victories = 4
  while (levelFor(profile.hero.xp) < 20 && victories < 36) {
    profile = win(profile, 2, 'abyssal')
    victories++
  }
  expect(levelFor(profile.hero.xp)).toBe(20)
  expect(victories).toBeLessThan(36)
  expect(() => parseBalanceConfig({ ...balance, progression: { ...balance.progression, firstClearXpShare: 0.9 } })).toThrow('progression')
})

it('debita uma única encomenda quando duas abas confirmam o mesmo saldo', async () => {
  const first = await SaveRepository.open()
  const second = await SaveRepository.open()
  try {
    const profile = win(hero(2), 1, 'normal')
    const starting = await first.commit(null, () => ({ ...profile, relicary: { ...profile.relicary, stock: { 'dungeon-1-seal': 18 } } }))
    const results = await Promise.allSettled([first, second].map((store) => store.commit(starting.revision,
      (saved) => fulfillCommission(saved!, 1, 'normal', 'tier-1-boots'))))
    expect(results.map(({ status }) => status).sort()).toEqual(['fulfilled', 'rejected'])
    const saved = await first.load()
    expect(saved?.relicary.stock['dungeon-1-seal']).toBeUndefined()
    expect(saved?.relicary.relics.filter(({ edition }) => edition?.source === 'commission')).toHaveLength(1)
  } finally {
    first.close()
    second.close()
  }
})
