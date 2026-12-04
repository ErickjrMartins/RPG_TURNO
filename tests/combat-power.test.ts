import { expect, it } from 'vitest'
import { balance, parseBalanceConfig } from '../src/content/balance'
import { classIds, type ClassId } from '../src/content/classes'
import { playerAction, shieldOf, startBattle } from '../src/domain/battle'
import { combatPowerFor, powerFromAttributes, temporaryPowerFor } from '../src/domain/combat-power'
import { xpAtLevel } from '../src/domain/experience'
import { criticalChanceFor } from '../src/domain/hero-combat'
import { toggleMageSlot, trainMageNode } from '../src/domain/mage'
import { attributesFor, decodeProfile, equip, newProfile, startAttempt } from '../src/domain/profile'
import { addRelic, addStock, markRelicSet, setPin, trainMastery } from '../src/domain/relicary'
import { smithRelic } from '../src/domain/smithing'

function ready(classId: ClassId = 'warrior', level = 10) {
  const profile = newProfile('Iara', classId, 'feminine')
  return { ...profile, hero: { ...profile.hero, xp: xpAtLevel(level) }, completed: ['ruins', 'gate'] as const }
}

it('usa os pesos solicitados sobre pontos percentuais e conta ataque e defesa uma única vez', () => {
  expect(powerFromAttributes({
    maxHealth: 120, physicalAttack: 10, magicAttack: 12, physicalDefense: 3, magicDefense: 4,
    criticalChance: 0.05, bonusCriticalDamage: 0.25, attackSpeed: 0.10, penetration: 2, maxMana: 80,
  })).toBeCloseTo(7084)
  for (const classId of classIds) {
    const profile = newProfile('Iara', classId, 'feminine')
    const stats = attributesFor(profile)
    expect(combatPowerFor(profile)).toBe(stats.hp + 15 * stats.power + 10 * stats.defense + 3000 + 50)
  }
  const noWeight = { ...balance, combatPower: { ...balance.combatPower, weights: { ...balance.combatPower.weights, penetration: -1 } } }
  expect(() => parseBalanceConfig(noWeight)).toThrow('combatPower.weights.penetration')
})

it('converte Precisão em crítico uma vez após aplicar o teto real', () => {
  const profile = newProfile('Iara', 'warrior', 'feminine')
  const base = attributesFor(profile)
  const boosted = { ...base, precision: 5, criticalChance: 0.01 }
  expect(criticalChanceFor(boosted)).toBeCloseTo(0.12)
  expect(combatPowerFor(profile, boosted) - combatPowerFor(profile, base)).toBe(600)
  const capped = { ...base, precision: 125 }
  expect(combatPowerFor(profile, { ...capped, criticalChance: 0.10 })).toBe(combatPowerFor(profile, capped))
})

it('recalcula nível, conjunto, gema, encantamento e maestria pela ficha equipada', () => {
  const profile = { ...ready(), gold: balance.economy.workshopFees.enchant }
  let bag = addRelic(addRelic(profile.relicary, 'veil-edge', 'blade', 'test'), 'ash-mantle', 'armor', 'test')
  bag = addStock(bag, { 'pin-power': 1, 'material-1-essence': 3, 'material-1-catalyst': 2, ash: 5 })
  bag = { ...bag, relics: bag.relics.map((item) => ({ ...item, grade: 2 })) }
  const geared = equip(equip({ ...profile, relicary: bag, completed: [...profile.completed] }, 'blade'), 'armor')
  expect(combatPowerFor(geared)).toBeGreaterThan(combatPowerFor({ ...geared, relicary: { ...bag, slots: {} } }))
  const gem = { ...geared, relicary: setPin(geared.relicary, 'blade', 'pin-power') }
  expect(combatPowerFor(gem) - combatPowerFor(geared)).toBe(45)
  const enchanted = smithRelic(gem, 'blade', { kind: 'enchant', rate: 'criticalChance' })
  expect(enchanted.gold).toBe(0)
  expect(combatPowerFor(enchanted) - combatPowerFor(gem)).toBe(240)
  const marked = markRelicSet(markRelicSet(enchanted.relicary, 'blade', 'sentinel'), 'armor', 'sentinel')
  const complete = { ...enchanted, relicary: marked }
  expect(combatPowerFor(complete)).toBeGreaterThan(combatPowerFor(enchanted))
  const drilled = { ...complete, relicary: trainMastery(marked, 'strike') }
  expect(combatPowerFor(drilled)).toBeGreaterThan(combatPowerFor(complete))
  expect(combatPowerFor({ ...drilled, hero: { ...drilled.hero, xp: xpAtLevel(11) } })).toBeGreaterThan(combatPowerFor(drilled))
  expect(combatPowerFor(decodeProfile(JSON.parse(JSON.stringify(drilled)))!)).toBe(combatPowerFor(drilled))
})

it('recalcula talentos e valoriza passivas e técnicas preparadas pelo Canalizador', () => {
  const setup = ready('mage')
  const base = { ...setup, completed: [...setup.completed] }
  const focus = trainMageNode(base, 'focus')
  expect(combatPowerFor(focus) - combatPowerFor(base)).toBe(2)
  const spark = trainMageNode(focus, 'spark')
  expect(combatPowerFor(spark)).toBeGreaterThan(combatPowerFor(focus))
  const trained = (['renew', 'thread', 'restoration'] as const).reduce(trainMageNode, spark)
  const healer = toggleMageSlot(toggleMageSlot(trained, 'oath'), 'restoration')
  expect(combatPowerFor(healer)).toBeGreaterThan(combatPowerFor(trained))
  const control = trainMageNode(spark, 'rain')
  expect(combatPowerFor(control)).toBeGreaterThan(combatPowerFor(spark))
  expect(combatPowerFor(toggleMageSlot(control, 'rain'))).toBeLessThan(combatPowerFor(control))
})

it('mantém bônus e penalidades de combate separados do Poder Total e ignora Vida perdida', () => {
  const setup = ready()
  const profile = { ...setup, completed: [...setup.completed] }
  const battleProfile = startAttempt(profile, 'drill', 0)
  const battle = startBattle(battleProfile)
  const hero = battle.units.find(({ id }) => id === 'hero')!
  expect(combatPowerFor(battleProfile)).toBe(combatPowerFor(profile))
  expect(temporaryPowerFor(battle, { ...hero, hp: 1 }, 'warrior')).toBe(0)
  const protectedHero = playerAction(battle, 'wall', 'hero').state.units.find(({ id }) => id === 'hero')!
  expect(shieldOf(protectedHero)).toBe(32)
  expect(temporaryPowerFor(battle, protectedHero, 'warrior')).toBe(32)
  const snapshot = { ...hero, effects: [{ kind: 'shield' as const, strength: 20, rounds: 2, source: 'opening-set' as const }] }
  expect(temporaryPowerFor(battle, snapshot, 'warrior')).toBe(0)
  expect(temporaryPowerFor(battle, { ...hero, effects: [{ kind: 'weakened', strength: 0.25, rounds: 2 }] }, 'warrior')).toBeLessThan(0)
  expect(combatPowerFor(battleProfile)).toBe(combatPowerFor(profile))
})
