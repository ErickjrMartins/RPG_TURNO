import 'fake-indexeddb/auto'
import { expect, it } from 'vitest'
import { balance, parseBalanceConfig } from '../src/content/balance'
import { equipmentTiers } from '../src/content/equipment-tiers'
import { familyMaterialId } from '../src/content/material-families'
import { familyMaterial } from '../src/content/materials'
import { relics, type RelicId } from '../src/content/relics'
import { craftRelic, craftingDetails, recipeFor, type CraftMethod } from '../src/domain/crafting'
import { creditQuote, creditsRemaining, grantCredits } from '../src/domain/economy'
import { claimLogin, rechargeRemaining, simulateRecharge } from '../src/domain/events'
import { xpAtLevel } from '../src/domain/experience'
import { workMaterial } from '../src/domain/materials'
import { saleDetails, sellRelic } from '../src/domain/merchant'
import { decodeProfile, newProfile, settleAttempt, startAttempt, type Profile } from '../src/domain/profile'
import { addRelic, createRelic, equipRelic, setPin } from '../src/domain/relicary'
import { SaveRepository } from '../src/persistence/save'

const now = Date.UTC(2026, 11, 4, 12)
const nextDay = now + 86_400_000
const { merchantCreditsPerDay, repeatCreditsPerDay, workshopFees } = balance.economy

function ready(gold = 100): Profile {
  const profile = newProfile('Iara', 'warrior', 'feminine')
  return { ...profile, completed: ['ruins', 'gate'], gold, hero: { ...profile.hero, xp: xpAtLevel(10) } }
}

function win(profile: Profile, dungeon = false, day = now) {
  const stage = startAttempt(profile, 'watch', profile.nextAttempt, dungeon ? { tier: 1, difficulty: 'normal' } : {})
  return { profile: settleAttempt(stage, stage.pending!, 'victory', day), attempt: stage.pending! }
}

it('prevê créditos quando a cota e o cofre limitam a mesma vitória e contabiliza somente o valor recebido', () => {
  const profile = { ...ready(497), economyDay: { day: Math.floor(now / 86_400_000), repeat: repeatCreditsPerDay - 10, merchant: 0 } }
  expect(creditQuote(profile, 22, now, 'repeat')).toEqual({ credited: 3, dailyLoss: 12, capacityLoss: 7 })
  expect(grantCredits(profile, 22, now, 'repeat')).toMatchObject({ gold: 500, economyDay: { repeat: repeatCreditsPerDay - 7 } })
  expect(creditQuote(profile, 22, now)).toEqual({ credited: 3, dailyLoss: 0, capacityLoss: 19 })
  expect(creditQuote(profile, 22, nextDay, 'repeat')).toEqual({ credited: 3, dailyLoss: 0, capacityLoss: 19 })
})

it('compartilha o limite de Créditos das repetições e preserva os saques, os desbloqueios e o primeiro prêmio', () => {
  const prior: Profile = { ...ready(), campaign: { ...ready().campaign, zones: { watch: { clears: 1, stars: 3 } } },
    economyDay: { day: Math.floor(now / 86_400_000), repeat: repeatCreditsPerDay - 5, merchant: 0 } }
  const partial = win(prior).profile
  expect(partial.gold - prior.gold).toBe(5)
  expect(partial.loot?.history[0]?.awards).toContainEqual(expect.objectContaining({ kind: 'gold', amount: 5 }))
  expect(creditsRemaining(partial, 'repeat', now - 86_400_000)).toBe(0)
  const first = win(partial, true).profile
  expect(first.gold - partial.gold).toBe(balance.dungeons.baseGold)
  const repeated = win(first, true)
  expect(repeated.profile.gold).toBe(first.gold)
  expect(repeated.profile.relicary.stock['dungeon-1-seal']).toBe(7)
  expect(repeated.profile.campaign.dungeons?.['1:normal']?.clears).toBe(2)
  expect(settleAttempt(repeated.profile, repeated.attempt, 'victory', now)).toBe(repeated.profile)
  expect(win(repeated.profile, true, nextDay).profile.gold).toBe(first.gold + balance.dungeons.baseGold)
  expect(creditsRemaining(partial, 'merchant', now)).toBe(merchantCreditsPerDay)
  expect(decodeProfile({ ...ready(), economyDay: { day: 1, merchant: -1, repeat: 0 } })).toBeNull()
  expect(decodeProfile(ready())).toEqual(ready())
})

it('vende a peça uma vez, devolve as gemas e compartilha o limite com a Oficina', () => {
  const ore = familyMaterialId(1, 'ore')
  const draft = ready()
  const bag = addRelic(draft.relicary, 'veil-edge', 'lote-a', 'watch')
  const relicary = setPin({ ...bag, stock: { [ore]: 5, 'pin-power': 1 } }, 'lote-a', 'pin-power')
  const profile = { ...draft, relicary }
  const item = relicary.relics[0]!
  const { price } = saleDetails(profile, item, now)
  expect(price).toBe(7)
  expect(() => sellRelic({ ...profile, relicary: equipRelic(relicary, item.key, 'weapon') }, item.key, price, now)).toThrow('Desequipe')
  expect(() => sellRelic(profile, item.key, price + 1, now)).toThrow('preço mudou')
  expect(() => sellRelic({ ...profile, gold: 499 }, item.key, price, now)).toThrow('Tesouraria')
  const nearLimit = { ...profile, economyDay: { day: Math.floor(now / 86_400_000), repeat: 0, merchant: merchantCreditsPerDay - price } }
  const sold = sellRelic(nearLimit, item.key, price, now)
  expect(sold.relicary.relics).toHaveLength(0)
  expect(sold.relicary.stock['pin-power']).toBe(1)
  expect(sold.gold - profile.gold).toBe(price)
  expect(() => sellRelic(sold, item.key, price, now)).toThrow('indisponível')
  expect(() => workMaterial(sold, ore, 'sell', now)).toThrow('Limite diário')
  const tomorrow = workMaterial(sold, ore, 'sell', nextDay).profile
  expect(tomorrow.gold - sold.gold).toBe(2)
  expect(tomorrow.relicary.stock[ore]).toBe(4)
})

it('mantém cada receita e melhoria sem retorno positivo em Créditos e não reaproveita chaves vendidas', () => {
  const draft = ready()
  const hero = { ...draft.hero, xp: xpAtLevel(balance.experience.hero.maxLevel) }
  const profile = { ...draft, hero }
  const methods: CraftMethod[] = ['standard', 'fragments', 'regional', 'signature']
  for (const id of Object.keys(relics) as RelicId[]) {
    for (const method of methods) {
      const recipe = recipeFor(id, method)
      if (!recipe) continue
      const item = createRelic(id, 'preview', 'craft', recipe.rarity, recipe.id)
      const { price } = saleDetails(profile, item, now)
      if (recipe.credits) expect(price * recipe.outputQuantity).toBeLessThan(recipe.credits)
      else expect(price).toBe(0)
    }
  }
  for (const tier of equipmentTiers.slice(1, -1)) {
    const next = equipmentTiers[tier.id]!
    for (const kind of ['weapon', 'armor'] as const) {
      const before = saleDetails(profile, createRelic(tier[kind], 'before', 'dungeon'), now).price
      const after = saleDetails(profile, createRelic(next[kind], 'after', 'evolution'), now).price
      const cost = balance.enhancement.evolution.baseCredits + balance.enhancement.evolution.creditsPerTier * tier.id
      expect(after - before).toBeLessThan(cost)
    }
  }
  const recipe = craftingDetails(profile, 'veil-edge').recipe!
  const supplied = { ...profile, relicary: { ...profile.relicary, stock: { ash: 500, ichor: 500 } } }
  const made = craftRelic(supplied, 'veil-edge')
  const item = made.relicary.relics[0]!
  const { price } = saleDetails(made, item, now)
  expect(saleDetails(made, { ...item, refine: 15, grade: 3 }, now).price).toBe(price)
  const sold = sellRelic(made, item.key, price, now)
  expect(sold.gold).toBe(supplied.gold - recipe.credits + price)
  expect(craftRelic(sold, 'veil-edge').relicary.relics[0]?.key).not.toBe(item.key)
})

it('cobra a Oficina sem alterar o estoque em falha e limita créditos e recargas do evento', () => {
  const ore = familyMaterialId(1, 'ore')
  const prepared = ready(0)
  const stocked = { ...prepared, relicary: { ...prepared.relicary, stock: { [ore]: 10 } } }
  expect(() => workMaterial(stocked, ore, 'refine', now)).toThrow('Créditos insuficientes')
  expect(stocked.relicary.stock[ore]).toBe(10)
  const refined = workMaterial({ ...stocked, gold: 15 }, ore, 'refine', now).profile
  expect(refined.gold).toBe(15 - workshopFees.refineMaterial)
  expect(refined.relicary.stock[familyMaterialId(2, 'ore')]).toBe(1)
  expect(familyMaterial(ore)!.price * balance.materials.families.ore.refineUnits + workshopFees.refineMaterial)
    .toBeGreaterThan(familyMaterial(familyMaterialId(2, 'ore'))!.price)
  const claim = claimLogin({ ...stocked, gold: 499 }, now)
  expect(claim.gold).toBe(500)
  expect(claim.loot?.history[0]?.awards).toContainEqual({ kind: 'gold', amount: 1, source: 'event:login' })
  expect(() => claimLogin(claim, now)).toThrow('já resgatada')
  const event = simulateRecharge(claim, 'vault', 'r-1', now)
  expect(simulateRecharge(event, 'vault', 'r-1', now)).toBe(event)
  expect(() => simulateRecharge(event, 'vault', 'r-2', now)).toThrow('Limite semanal')
  expect(rechargeRemaining(simulateRecharge(event, 'sparks', 'r-2', now).events)).toBe(40)
  expect(() => parseBalanceConfig({ ...balance, economy: { ...balance.economy, resaleFraction: 1.1 } })).toThrow('resaleFraction')
})

it('grava a venda, o débito do limite e o estoque uma vez mesmo com duas abas', async () => {
  const first = await SaveRepository.open()
  const second = await SaveRepository.open()
  try {
    const draft = ready()
    const seed = await first.commit(null, () => ({ ...draft, relicary: addRelic(draft.relicary, 'veil-edge', 'lote-a', 'watch') }))
    const { price } = saleDetails(seed, seed.relicary.relics[0]!, now)
    const both = await Promise.allSettled([first, second].map((store) => store.commit(seed.revision, (current) => sellRelic(current!, 'lote-a', price, now))))
    expect(both.map(({ status }) => status).sort()).toEqual(['fulfilled', 'rejected'])
    const saved = await second.load()
    expect(saved?.gold).toBe(draft.gold + price)
    expect(saved?.relicary.relics).toHaveLength(0)
    expect(saved?.economyDay?.merchant).toBe(price)
  } finally {
    first.close()
    second.close()
  }
})
