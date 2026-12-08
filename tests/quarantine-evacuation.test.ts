import { describe, expect, it } from 'vitest'
import { quarantineEvacuation as objective } from '../src/content/campaign'
import { advanceBattle, availableTargets, initiative, playerAction, startBattle, type Battle } from '../src/domain/battle'
import { xpAtLevel } from '../src/domain/experience'
import { isProfile, newProfile, settleAttempt, startAttempt, type Profile } from '../src/domain/profile'

function veteran(): Profile {
  const fresh = newProfile('Jo do Posto', 'warrior', 'feminine')
  return { ...fresh, hero: { ...fresh.hero, xp: xpAtLevel(12) }, completed: ['ruins', 'gate'] }
}

function takeTurn(battle: Battle, skill: string, target: string): Battle {
  let { state } = playerAction(battle, skill, target)
  while (state.phase === 'resolution') state = advanceBattle(state).state
  return state
}

function winFrom(initial: Battle): Battle {
  let battle = initial
  for (let i = 0; battle.phase === 'player' && i < 25; i++) {
    const attack = battle.skills[0]!
    const target = availableTargets(battle, attack)[0]!
    battle = takeTurn(battle, attack.id, target.id)
  }
  expect(battle.phase).toBe('victory')
  return battle
}

describe('Evacuação no Posto da Quarentena', () => {
  it('inclui a socorrista só na operação escolhida e mantém as modalidades existentes', () => {
    const normal = startBattle(startAttempt(veteran(), 'watch', 2))
    expect(normal.evacuation).toBeUndefined()
    expect(normal.units.some(({ id }) => id === objective.civilianId)).toBe(false)
    const escort = startAttempt(veteran(), 'watch', 2, { evacuation: true })
    expect(isProfile(escort)).toBe(true)
    const battle = startBattle(escort)
    expect(battle.evacuation).toBe('holding')
    expect(initiative(battle).some(({ id }) => id === objective.civilianId)).toBe(false)
    expect(() => startAttempt(veteran(), 'watch', 2, { evacuation: true, challenge: true })).toThrow('resgate')
  })

  it('permite escudar Nara, conclui a evacuação e entrega o bônus uma única vez', () => {
    const profile = startAttempt(veteran(), 'watch', 5, { evacuation: true })
    const protectedRound = takeTurn(startBattle(profile), 'wall', objective.civilianId)
    expect(protectedRound.units.find(({ id }) => id === objective.civilianId)?.hp).toBe(objective.stats.hp)
    const finished = winFrom(protectedRound)
    expect(finished.evacuation).toBe('rescued')
    expect(finished.units.some(({ id }) => id === objective.civilianId)).toBe(false)
    const result = settleAttempt(profile, finished.attempt, 'victory', 10_000, { rounds: finished.round, corrosion: 0, fallen: 0, rescued: true })
    expect(result.campaign.zones.watch?.rescued).toBe(true)
    expect(result.loot?.history[0]?.awards).toContainEqual({
      kind: 'stock', item: objective.reward, source: 'mission:quarantine-rescue', amount: 1,
    })
    expect(() => startAttempt(result, 'watch', 6, { evacuation: true })).toThrow('resgate')
    const repeat = startAttempt(result, 'watch', 6)
    expect(settleAttempt(repeat, repeat.pending!, 'victory').campaign.zones.watch?.rescued).toBe(true)
  })

  it('deixa purificar o Posto mesmo quando o foco derruba a socorrista', () => {
    const profile = startAttempt(veteran(), 'watch', 7, { evacuation: true })
    const battle = startBattle(profile)
    let state = battle
    for (let round = 1; round <= objective.rounds; round++) {
      const strike = advanceBattle({ ...state, phase: 'resolution', queue: [objective.focusId] })
      expect(strike.events.some(({ kind, target }) => kind === 'damage' && target === objective.civilianId)).toBe(true)
      state = advanceBattle(strike.state).state
    }
    expect(state.evacuation).toBe('failed')
    const finished = winFrom(state)
    const result = settleAttempt(profile, finished.attempt, 'victory')
    expect(result.campaign.zones.watch?.rescued).toBeUndefined()
    expect(result.campaign.zones.watch?.clears).toBe(1)
    expect(startAttempt(result, 'watch', 7, { evacuation: true }).pending?.evacuation).toBe(true)
  })
})
