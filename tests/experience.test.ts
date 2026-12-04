import { expect, it } from 'vitest'
import { experienceFor, xpAtLevel } from '../src/domain/experience'
import { magePoints, trainMageNode } from '../src/domain/mage'
import { attributesFor, decodeProfile, newProfile, settleAttempt, startAttempt } from '../src/domain/profile'
import { setTestProgress } from '../src/domain/test-admin'

it.each([
  [0, 1, 0], [99, 1, 99], [100, 2, 0], [199, 2, 99], [200, 3, 0], [750, 8, 50],
])('resolve %i XP no nível %i com %i XP na faixa', (total, level, current) => {
  expect(experienceFor(total)).toEqual({ level, current, required: 100 })
  expect(xpAtLevel(level) + current).toBe(total)
})

it('aplica as duas vitórias ao nível, aos atributos e aos pontos do Canalizador', () => {
  const hero = newProfile('Íris', 'mage', 'feminine')
  const station = startAttempt(hero, 'ruins', 42)
  const afterStation = settleAttempt(station, station.pending!, 'victory', 1)
  const trained = trainMageNode(trainMageNode(afterStation, 'focus'), 'spark')
  expect(experienceFor(trained.hero.xp)).toEqual({ level: 1, current: 60, required: 100 })
  expect(magePoints(trained)).toBe(0)

  const gate = startAttempt(trained, 'gate', 42)
  const won = settleAttempt(gate, gate.pending!, 'victory', 2)
  expect(won.hero.xp - trained.hero.xp).toBe(80)
  expect(experienceFor(won.hero.xp)).toEqual({ level: 2, current: 40, required: 100 })
  expect(attributesFor(won).hp - attributesFor(trained).hp).toBe(8)
  expect(magePoints(won)).toBe(2)
  expect(settleAttempt(won, gate.pending!, 'victory', 3)).toBe(won)

  const restored = decodeProfile(JSON.parse(JSON.stringify(won)))!
  expect(restored.schemaVersion).toBe(9)
  expect(restored).toEqual(won)
  expect(magePoints(restored)).toBe(2)
  expect(decodeProfile({ ...restored, schemaVersion: 8 })).toEqual(won)
})

it('preserva o XP parcial ao manter o nível e usa o limiar ao saltar níveis no painel de testes', () => {
  const hero = newProfile('Ravi', 'archer', 'masculine')
  const partial = { ...hero, hero: { ...hero.hero, xp: 140 } }
  const fields = { gold: 0, supplies: 0, troops: {} }
  expect(setTestProgress(partial, { ...fields, level: 2 }).hero.xp).toBe(140)
  const raised = setTestProgress(partial, { ...fields, level: 8 })
  expect(raised.hero.xp).toBe(700)
  expect(experienceFor(raised.hero.xp)).toEqual({ level: 8, current: 0, required: 100 })
})
