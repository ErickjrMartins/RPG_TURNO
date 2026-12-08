import { describe, expect, it } from 'vitest'
import { tunnelSignal } from '../src/content/campaign'
import { advanceBattle, availableTargets, playerAction, shieldOf, skillBlocked, startBattle, type Battle } from '../src/domain/battle'
import { xpAtLevel } from '../src/domain/experience'
import { isProfile, newProfile, settleAttempt, startAttempt, type Profile } from '../src/domain/profile'

function prepared(): Profile {
  const profile = newProfile('Jo da Central', 'warrior', 'feminine')
  return { ...profile, hero: { ...profile.hero, xp: xpAtLevel(8) }, completed: ['ruins', 'gate'],
    campaign: { ...profile.campaign, zones: { watch: { clears: 1, stars: 2 } } } }
}

function turn(battle: Battle, skill: string, target: string): Battle {
  let { state } = playerAction(battle, skill, target)
  while (state.phase === 'resolution') state = advanceBattle(state).state
  return state
}

function strike(battle: Battle): Battle {
  const skill = battle.skills[0]!
  return turn(battle, skill.id, availableTargets(battle, skill)[0]!.id)
}

describe('Frequência Perdida', () => {
  it('mantém o rádio só na operação de sinal', () => {
    const profile = prepared()
    for (const options of [{}, { challenge: true }]) {
      const battle = startBattle(startAttempt(profile, 'hollow', 72, options))
      expect(battle.signalFrequencies).toBeUndefined()
      expect(battle.skills.some(({ id }) => id === tunnelSignal.skill)).toBe(false)
    }
    expect(() => startAttempt(profile, 'hollow', 72, { signal: true, challenge: true })).toThrow('sinal')
    const attempt = startAttempt(profile, 'hollow', 72, { signal: true })
    expect(isProfile(attempt)).toBe(true)
    const stage = startBattle(attempt)
    expect(stage.signalFrequencies).toBe(0)
    expect(() => playerAction(stage, tunnelSignal.skill, 'hero')).toThrow('indisponível')
  })

  it('bloqueia a sintonia no pulso e concede o bônus após as duas frequências e a vitória', () => {
    const profile = startAttempt(prepared(), 'hollow', 55, { signal: true })
    let battle = startBattle(profile)
    for (let step = 0; !battle.nucleus && step < 8; step++) battle = strike(battle)
    expect(battle.nucleus).toBe(true)
    const skill = battle.skills.find(({ id }) => id === tunnelSignal.skill)!
    let pulseTest: Battle = { ...battle, dungeonPulseRound: battle.round }
    expect(skillBlocked(pulseTest, skill)).toBe('Rádio bloqueado pelo pulso')
    expect(() => turn(pulseTest, tunnelSignal.skill, 'hero')).toThrow('indisponível')
    const abyss = pulseTest.skills.find((entry) => entry.abyss && !skillBlocked(pulseTest, entry))!
    pulseTest = turn(pulseTest, abyss.id, 'hero')
    expect(pulseTest.dungeonPulseRound).not.toBe(battle.round)
    expect(pulseTest.signalFrequencies).toBe(0)

    for (let step = 0; battle.signalFrequencies !== tunnelSignal.frequencies && step < 6; step++) {
      if (skillBlocked(battle, skill)) {
        battle = strike(battle)
      } else {
        const tuned = playerAction(battle, tunnelSignal.skill, 'hero').state
        expect(shieldOf(tuned.units[0]!)).toBeGreaterThanOrEqual(tunnelSignal.coverShield)
        battle = tuned
        while (battle.phase === 'resolution') battle = advanceBattle(battle).state
      }
    }
    expect(battle.signalFrequencies).toBe(tunnelSignal.frequencies)
    expect(skillBlocked(battle, skill)).toBe('Sinal restabelecido')
    for (let step = 0; battle.phase === 'player' && step < 12; step++) battle = strike(battle)
    expect(battle.phase).toBe('victory')
    const cleared = settleAttempt(profile, battle.attempt, 'victory', 10_000, {
      rounds: battle.round, corrosion: 0, fallen: 0, signalRestored: true,
    })
    expect(cleared.campaign.zones.hollow?.signalRestored).toBe(true)
    expect(cleared.loot?.history[0]?.awards).toContainEqual({
      kind: 'stock', item: tunnelSignal.reward, amount: 1, source: 'mission:tunnel-signal',
    })
    expect(() => startAttempt(cleared, 'hollow', 81, { signal: true })).toThrow('sinal')
    const repeat = startAttempt(cleared, 'hollow', 81)
    expect(settleAttempt(repeat, repeat.pending!, 'victory').campaign.zones.hollow?.signalRestored).toBe(true)
  })

  it('permite purificar o Túnel e voltar ao sinal se o núcleo cair cedo', () => {
    const profile = startAttempt(prepared(), 'hollow', 92, { signal: true })
    const cleared = settleAttempt(profile, profile.pending!, 'victory')
    expect(cleared.campaign.zones.hollow?.clears).toBe(1)
    expect(cleared.campaign.zones.hollow?.signalRestored).toBeUndefined()
    expect(startAttempt(cleared, 'hollow', 81, { signal: true }).pending?.signal).toBe(true)
  })
})
