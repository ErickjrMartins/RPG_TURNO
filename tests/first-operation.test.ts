import { describe, expect, it } from 'vitest'
import { dungeonDifficulties } from '../src/content/dungeon-modes'
import { startBattle } from '../src/domain/battle'
import { pinCommission } from '../src/domain/commissions'
import { relayContractThreads } from '../src/domain/events'
import { isProfile, newProfile, settleAttempt, startAttempt, type Profile } from '../src/domain/profile'
import { stationLesson } from '../src/ui/tutorial'

const now = Date.UTC(2026, 11, 7, 12)

function readyForHollow(): Profile {
  const profile = newProfile('Iara dos Selos', 'mage', 'feminine')
  return { ...profile, completed: ['ruins', 'gate'], campaign: { ...profile.campaign,
    zones: { watch: { clears: 1, stars: 2 } } } }
}

describe('Primeira operação', () => {
  it.each([['warrior', 'strike', 'wall'], ['archer', 'shot', 'mark'], ['mage', 'spark', 'rain']] as const)(
    'ensina o ataque básico e uma técnica da classe %s', (classId, basic, technique) => {
      const battle = startBattle(startAttempt(newProfile('Iara', classId, 'feminine'), 'ruins', 19))
      expect(stationLesson(battle, basic, new Set())).toMatchObject({ skill: basic, target: true })
      const round = { ...battle, round: 2 }
      expect(stationLesson(round, technique, new Set([basic]))).toMatchObject({ skill: technique, target: true })
      expect(stationLesson(round, technique, new Set([basic, technique])).skill).toBeUndefined()
    },
  )

  it('fixa uma encomenda válida sem consumir o saldo e mantém a compatibilidade do perfil', () => {
    const original = readyForHollow()
    expect(isProfile(original)).toBe(true)
    const pinned = pinCommission(original, 1, 'normal', 'veil-edge')
    expect(pinned.gearGoal).toEqual({ tier: 1, difficulty: 'normal', item: 'veil-edge' })
    expect(isProfile(pinned)).toBe(true)
    expect(pinned.relicary).toBe(original.relicary)
    expect(() => pinCommission(original, 1, dungeonDifficulties[1]!, 'veil-edge')).toThrow('Encomenda indisponível')
  })

  it('concede o prêmio semanal somente uma vez após a vitória no desafio', () => {
    const normal = startAttempt(readyForHollow(), 'hollow', 19)
    const ordinary = settleAttempt(normal, normal.pending!, 'victory', now)
    expect(ordinary.events.relayContractCycle).toBeUndefined()

    const finish = (profile: Profile, time: number, result: 'victory' | 'defeat') => {
      const prepared = startAttempt(profile, 'hollow', 19, { challenge: true })
      return settleAttempt(prepared, prepared.pending!, result, time)
    }
    const defeat = finish(ordinary, now, 'defeat')
    expect(defeat.events.relayContractCycle).toBeUndefined()
    const first = finish(defeat, now, 'victory')
    expect(first.events.relayContractCycle).toEqual(expect.any(Number))
    expect(first.loot?.history[0]?.awards).toContainEqual({
      kind: 'stock', item: 'profaned-thread', amount: relayContractThreads, source: 'event:relay-contract',
    })
    const repeat = finish(first, now, 'victory')
    expect(repeat.loot?.history[0]?.awards.some(({ source }) => source === 'event:relay-contract')).toBe(false)
    expect(finish(repeat, now + 7 * 86_400_000, 'victory').loot?.history[0]?.awards.some(({ source }) => source === 'event:relay-contract')).toBe(true)
  })
})
