import { expect, it } from 'vitest'
import { combatPowerFor } from '../src/domain/combat-power'
import { craftRelic, craftingDetails } from '../src/domain/crafting'
import { firstForgeModel, firstForgeOpen, firstForgePiece, firstForgeReward } from '../src/domain/first-forge'
import { equip, isProfile, newProfile, settleAttempt, startAttempt } from '../src/domain/profile'

const now = new Date(2026, 10, 25, 12).valueOf()
const score = { rounds: 4, fallen: 0, corrosion: 0 }

function afterLine7() {
  let profile = newProfile('Iara', 'warrior', 'feminine')
  for (const encounter of ['ruins', 'gate'] as const) {
    const started = startAttempt(profile, encounter, 9)
    profile = settleAttempt(started, started.pending!, 'victory', now, score)
  }
  return profile
}

it('complementa os materiais da primeira receita no espólio, sem liberar por derrota ou pagar novamente', () => {
  const base = afterLine7()
  expect(firstForgeOpen(base)).toBe(true)
  const spent = { ...base, gold: 0, relicary: { ...base.relicary, stock: { ash: 0, ichor: 0 } } }
  const entry = startAttempt(spent, 'watch', 459, { evacuation: true })
  const lost = settleAttempt(entry, entry.pending!, 'defeat', now)
  expect(lost.campaign.firstForge).toBeUndefined()
  expect(firstForgeOpen(lost)).toBe(true)
  const retry = startAttempt(lost, 'watch', 460)
  const won = settleAttempt(retry, retry.pending!, 'victory', now, score)
  expect(won.campaign.firstForge).toBe('supplied')
  expect(craftingDetails(won, firstForgeModel).restrictions).toEqual([])
  expect(won.loot?.history[0]?.awards).toContainEqual(expect.objectContaining({ item: 'ash', source: firstForgeReward }))
  expect(settleAttempt(won, retry.pending!, 'victory', now, score)).toBe(won)

  const repeat = startAttempt(won, 'watch', 461)
  const second = settleAttempt(repeat, repeat.pending!, 'victory', now, score)
  const awards = second.loot?.history[0]?.awards ?? []
  expect(awards.some(({ source }) => source === firstForgeReward)).toBe(false)
})

it('mantém o progresso salvo, confirma a missão ao equipar a peça fabricada e atualiza o Poder', () => {
  const started = startAttempt(afterLine7(), 'watch', 461)
  const won = settleAttempt(started, started.pending!, 'victory', now, score)
  expect(won.loot?.history[0]?.awards.some(({ source }) => source === firstForgeReward)).toBe(false)
  const forged = craftRelic(won, firstForgeModel)
  const saved = JSON.parse(JSON.stringify(forged))
  expect(isProfile(saved)).toBe(true)
  expect(saved.campaign.firstForge).toBe('supplied')
  expect(firstForgePiece(saved)?.edition?.source).toBe('craft')
  const worn = equip(saved, firstForgePiece(saved)!.key)
  expect(worn.campaign.firstForge).toBe('complete')
  expect(combatPowerFor(worn)).toBeGreaterThan(combatPowerFor(forged))
  expect(isProfile(JSON.parse(JSON.stringify(worn)))).toBe(true)
})

it('mantém compatibilidade com saves que já tinham purificado o Posto', () => {
  const base = afterLine7()
  const legacy = { ...base, campaign: { ...base.campaign, zones: { watch: { stars: 2, clears: 1 } } } }
  expect(isProfile(legacy)).toBe(true)
  expect(firstForgeOpen(legacy)).toBe(false)
  const repeat = startAttempt(legacy, 'watch', 462)
  const won = settleAttempt(repeat, repeat.pending!, 'victory', now, score)
  expect(won.campaign.firstForge).toBeUndefined()
})
