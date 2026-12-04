import { expect, it } from 'vitest'
import { enemyXpMultiplier, experienceFor, gainExperience, maxHeroLevel, migrateLegacyXp, xpAtLevel } from '../src/domain/experience'
import { victoryExperience } from '../src/domain/experience-rewards'
import { startBattle } from '../src/domain/battle'
import { claimLogin } from '../src/domain/events'
import { magePoints, trainMageNode } from '../src/domain/mage'
import { attributesFor, decodeProfile, newProfile, settleAttempt, startAttempt } from '../src/domain/profile'
import { setTestProgress } from '../src/domain/test-admin'

it.each([
  [0, 1, 0, 100], [99, 1, 99, 100], [100, 2, 0, 348], [447, 2, 347, 348], [448, 3, 0, 722], [750, 3, 302, 722],
])('resolve %i XP no nível %i com %i XP na faixa', (total, level, current, required) => {
  expect(experienceFor(total)).toEqual({ level, current, required, atMax: false })
  expect(xpAtLevel(level) + current).toBe(total)
})

it('aplica as duas vitórias ao nível, aos atributos e aos pontos do Canalizador', () => {
  const hero = newProfile('Íris', 'mage', 'feminine')
  const station = startAttempt(hero, 'ruins', 42)
  const afterStation = settleAttempt(station, station.pending!, 'victory', 1)
  const trained = trainMageNode(trainMageNode(afterStation, 'focus'), 'spark')
  expect(experienceFor(trained.hero.xp)).toMatchObject({ level: 1, current: 60, required: 100 })
  expect(magePoints(trained)).toBe(0)

  const gate = startAttempt(trained, 'gate', 42)
  const won = settleAttempt(gate, gate.pending!, 'victory', 2)
  expect(won.hero.xp - trained.hero.xp).toBe(80)
  expect(experienceFor(won.hero.xp)).toMatchObject({ level: 2, current: 40, required: 348 })
  expect(attributesFor(won).hp - attributesFor(trained).hp).toBe(8)
  expect(magePoints(won)).toBe(2)
  expect(settleAttempt(won, gate.pending!, 'victory', 3)).toBe(won)

  const restored = decodeProfile(JSON.parse(JSON.stringify(won)))!
  expect(restored.schemaVersion).toBe(10)
  expect(restored).toEqual(won)
  expect(magePoints(restored)).toBe(2)
  const migrated = decodeProfile({ ...restored, schemaVersion: 9 })!
  expect(migrated.hero.xp).toBe(239)
  expect(migrated.mageRanks).toEqual(won.mageRanks)
  expect(migrated.pending).toBe(won.pending)
  expect(magePoints(migrated)).toBe(magePoints(won))
  expect(decodeProfile(migrated)).toBe(migrated)
})

it('preserva o XP parcial ao manter o nível e usa o limiar ao saltar níveis no painel de testes', () => {
  const hero = newProfile('Ravi', 'archer', 'masculine')
  const partial = { ...hero, hero: { ...hero.hero, xp: 140 } }
  const fields = { gold: 0, supplies: 0, troops: {} }
  expect(setTestProgress(partial, { ...fields, level: 2 }).hero.xp).toBe(140)
  const raised = setTestProgress(partial, { ...fields, level: 8 })
  expect(raised.hero.xp).toBe(xpAtLevel(8))
  expect(experienceFor(raised.hero.xp)).toMatchObject({ level: 8, current: 0 })
})

it('transfere o excedente por vários níveis, limita o XP no teto e converte o progresso antigo com precisão', () => {
  expect(experienceFor(gainExperience(90, 460))).toMatchObject({ level: 3, current: 102 })
  const maxXp = xpAtLevel(maxHeroLevel)
  expect(gainExperience(maxXp - 10, 150)).toBe(maxXp)
  expect(gainExperience(maxXp, 150)).toBe(maxXp)
  expect(experienceFor(maxXp)).toEqual({ level: maxHeroLevel, current: 0, required: 0, atMax: true })
  expect(migrateLegacyXp(29)).toBe(29)
  expect(migrateLegacyXp(9_999)).toBe(maxXp)
})

it('premia a primeira missão secundária e o desafio, com penalidade contra inimigos inferiores', () => {
  expect(enemyXpMultiplier(10, 9)).toBe(0.88)
  expect(enemyXpMultiplier(10, 2)).toBe(0)
  expect(enemyXpMultiplier(10, 30)).toBe(1.25)
  const hero = { ...newProfile('Íris', 'mage', 'feminine'), completed: ['ruins', 'gate'] as const }
  const first = startAttempt({ ...hero, completed: [...hero.completed], hero: { ...hero.hero, xp: xpAtLevel(2) } }, 'watch', 42)
  expect(victoryExperience(first, first.pending!)).toBe(122)
  const cleared = settleAttempt(first, first.pending!, 'victory', 1)
  expect(settleAttempt(cleared, first.pending!, 'victory', 1)).toBe(cleared)
  const repeat = startAttempt(cleared, 'watch', 43)
  expect(victoryExperience(repeat, repeat.pending!)).toBe(97)
  expect(victoryExperience(repeat, { ...repeat.pending!, challenge: true })).toBe(130)
  const veteran = { ...repeat, hero: { ...repeat.hero, xp: xpAtLevel(20) } }
  expect(victoryExperience(veteran, { ...repeat.pending!, challenge: true })).toBe(0)
  expect(settleAttempt(veteran, repeat.pending!, 'defeat').hero.xp).toBe(veteran.hero.xp)
})

it('usa níveis fixos nos desafios avançados e paga o evento uma vez por dia', () => {
  const hero = newProfile('Íris', 'mage', 'feminine')
  const veteran = { ...hero, hero: { ...hero.hero, xp: xpAtLevel(30) }, campaign: {
    ...hero.campaign, zones: { frostpath: { stars: 3, clears: 1 }, observatory: { stars: 2, clears: 1 } },
  }, completed: ['ruins', 'gate'] as ('ruins' | 'gate')[] }
  const normal = startAttempt(veteran, 'observatory', 42)
  const challenge = startAttempt(veteran, 'observatory', 42, { challenge: true })
  const normalEnemies = startBattle(normal).units.filter((unit) => unit.team === 'enemies')
  const enemies = startBattle(challenge).units.filter((unit) => unit.team === 'enemies')
  expect(enemies.map((unit) => unit.level)).toEqual([11, 11, 12])
  expect(enemies[0]!.hp).toBeGreaterThan(normalEnemies[0]!.hp)
  expect(enemies[2]!.category).toBe('miniBoss')
  expect(victoryExperience(normal, normal.pending!)).toBe(0)
  expect(victoryExperience(challenge, challenge.pending!)).toBe(0)
  const tiered = startAttempt(veteran, 'observatory', 42, { challenge: true, tier: 4 })
  expect(victoryExperience(tiered, tiered.pending!)).toBe(Math.floor(experienceFor(veteran.hero.xp).required * 0.05))

  const now = Date.UTC(2026, 11, 2, 12)
  const daily = claimLogin(hero, now)
  expect(daily.hero.xp).toBe(20)
  expect(() => claimLogin(daily, now)).toThrow('já resgatada')
})
