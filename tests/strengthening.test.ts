import { transferEquipment } from '../src/domain/equipment-migration'
import { expect, it, vi } from 'vitest'
import { balance, parseBalanceConfig } from '../src/content/balance'
import { combatPowerFor } from '../src/domain/combat-power'
import { equipmentBonuses } from '../src/domain/equipment-scaling'
import { attributesFor, decodeProfile, equip, newProfile, startAttempt } from '../src/domain/profile'
import { addRelic, addStock, gradeRelic } from '../src/domain/relicary'
import { strengtheningCosts, strengtheningDetails, strengthenRelic } from '../src/domain/strengthening'

function prepared(rank: number) {
  const profile = newProfile('Iara', 'warrior', 'feminine')
  const bag = addStock(addRelic(profile.relicary, 'veil-edge', 'blade', 'test'), {
    ash: 200, ichor: 30, 'refinement-stone': 30, graft: 1,
  })
  return { ...profile, gold: 300, relicary: { ...bag, relics: [{ ...bag.relics[0]!, refine: rank }] } }
}

it('cobre os 15 graus e calcula o custo esperado com a proteção progressiva', () => {
  expect(Array.from({ length: 15 }, (_, i) => strengtheningCosts(i + 1).chance))
    .toEqual([1, 1, 1, 0.95, 0.90, 0.85, 0.80, 0.70, 0.60, 0.50, 0.45, 0.40, 0.35, 0.30, 0.25])
  expect(strengtheningCosts(1)).toMatchObject({ attempts: 1, average: { credits: 2, ash: 2, catalyst: 1 } })
  expect(strengtheningCosts(4).attempts).toBeCloseTo(1.05)
  const fifteenth = strengtheningCosts(15)
  const expected = 1 + 0.75 + 0.75 * 0.65 + 0.75 * 0.65 * 0.55 + 0.75 * 0.65 * 0.55 * 0.45
    + 0.75 * 0.65 * 0.55 * 0.45 * 0.35
  expect(fifteenth.attempts).toBeCloseTo(expected)
  expect(fifteenth.average.credits).toBeCloseTo(16 * expected)
  expect(fifteenth.average.ash).toBeCloseTo(16 * expected)
  expect(strengtheningCosts(15, 5)).toMatchObject({ chance: 1, attempts: 1 })
})

it('conserva a peça, desconta só o preço e garante +15 após cinco falhas salvas', () => {
  let profile = equip(prepared(14), 'blade')
  const item = profile.relicary.relics[0]!
  const stats = attributesFor(profile)
  for (let tries = 1; tries <= 5; tries++) {
    const result = strengthenRelic(profile, item.key, () => 0.99)
    expect(result).toMatchObject({ success: false, rank: 14, profile: { gold: 300 - 16 * tries } })
    expect(result.profile.relicary.stock).toMatchObject({ ash: 200 - 16 * tries, ichor: 30 - tries, 'refinement-stone': 30 })
    expect(result.profile.relicary.slots).toEqual(profile.relicary.slots)
    expect(result.profile.relicary.relics[0]).toEqual({ ...item, strengtheningFailures: tries })
    profile = decodeProfile(JSON.parse(JSON.stringify(result.profile)))!
    expect(attributesFor(profile)).toEqual(stats)
  }
  const result = strengthenRelic(profile, item.key, () => 0.99999)
  expect(result).toMatchObject({ success: true, rank: 15, profile: { gold: 204 } })
  const upgraded = result.profile.relicary.relics[0]!
  expect(upgraded.strengtheningFailures).toBeUndefined()
  expect(upgraded.strengtheningStart).toBe(14)
  expect(equipmentBonuses(upgraded).power).toBeCloseTo(equipmentBonuses(item).power * 1.08)
  expect(combatPowerFor(result.profile)).toBeGreaterThan(combatPowerFor(profile))
  expect(() => strengthenRelic(result.profile, item.key, () => 0)).toThrow('Fortalecimento máximo')
})

it('aplica o composto do +0 ao +15 e consome pedra quando falta icor', () => {
  let profile = prepared(0)
  profile.relicary.stock.ichor = 0
  const base = equipmentBonuses(profile.relicary.relics[0]!).power
  for (let rank = 1; rank <= 15; rank++) {
    const item = profile.relicary.relics[0]!
    const plan = strengtheningDetails(profile, item)!
    expect(plan.after.power).toBeGreaterThan(plan.before.power)
    expect(plan.materials).toContainEqual(expect.objectContaining({ id: 'refinement-stone', amount: 1 }))
    profile = strengthenRelic(profile, item.key, () => 0).profile
    expect(equipmentBonuses(profile.relicary.relics[0]!)).toEqual(plan.after)
  }
  expect(equipmentBonuses(profile.relicary.relics[0]!).power).toBeCloseTo(base * 1.08 ** 15)
  expect(profile.relicary.stock['refinement-stone']).toBe(15)
})

it('conta ganhos fracionários de fortalecimento e grau no Poder do Broche equipado', () => {
  const base = newProfile('Iara', 'warrior', 'feminine')
  const bag = addStock(addRelic(base.relicary, 'dawn-brooch', 'brooch', 'ruins'), { ash: 20, ichor: 20, 'curse-core': 1 })
  const stored = { ...base, gold: 50, relicary: bag }
  const storedUpgraded = strengthenRelic(stored, 'brooch', () => 0).profile
  expect(combatPowerFor(storedUpgraded)).toBe(combatPowerFor(stored))

  const equipped = equip(stored, 'brooch')
  const strengthened = strengthenRelic(equipped, 'brooch', () => 0).profile
  expect(attributesFor(strengthened)).toEqual(attributesFor(equipped))
  expect(combatPowerFor(strengthened)).toBeGreaterThan(combatPowerFor(equipped))

  const graded = { ...strengthened, relicary: gradeRelic(strengthened.relicary, 'brooch') }
  expect(attributesFor(graded)).toEqual(attributesFor(strengthened))
  expect(combatPowerFor(graded)).toBeGreaterThan(combatPowerFor(strengthened))
  expect(combatPowerFor(decodeProfile(JSON.parse(JSON.stringify(graded)))!)).toBe(combatPowerFor(graded))
})

it('valida saldo e disponibilidade antes de rolar e zera proteção ao transferir', () => {
  const profile = prepared(3)
  const roll = vi.fn(() => 0)
  expect(() => strengthenRelic({ ...profile, gold: 0 }, 'blade', roll)).toThrow('Créditos insuficientes')
  const noStock = { ...profile, relicary: { ...profile.relicary, stock: {} } }
  expect(() => strengthenRelic(noStock, 'blade', roll)).toThrow('Material insuficiente')
  expect(() => strengthenRelic(startAttempt(profile, 'ruins', 0), 'blade', roll)).toThrow('na base')
  expect(roll).not.toHaveBeenCalled()
  const failed = strengthenRelic(profile, 'blade', () => 0.99).profile
  const bag = addRelic(failed.relicary, 'veil-edge', 'other', 'test')
  const transferred = transferEquipment({ ...failed, completed: ['ruins'], relicary: bag }, 'blade', 'other').relicary
  expect(transferred.relics.map(({ refine, strengtheningFailures }) => [refine, strengtheningFailures]))
    .toEqual([[0, undefined], [3, undefined]])
})

it('rejeita tabelas incompletas, chances inválidas e proteção sem limite', () => {
  const change = (overrides: Partial<typeof balance.enhancement.refine>) => ({
    ...balance, enhancement: { ...balance.enhancement, refine: { ...balance.enhancement.refine, ...overrides } },
  })
  expect(() => parseBalanceConfig(change({ successByRank: [1, 1] }))).toThrow('successByRank')
  expect(() => parseBalanceConfig(change({ successByRank: [1.01] }))).toThrow('successByRank')
  expect(() => parseBalanceConfig(change({ pity: { chancePerFailure: 0.1, guaranteeAfter: 0 } }))).toThrow('guaranteeAfter')
})
