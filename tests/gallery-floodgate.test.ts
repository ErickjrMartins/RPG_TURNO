import { describe, expect, it } from 'vitest'
import { galleryFlood } from '../src/content/campaign'
import { advanceBattle, availableTargets, battleScore, playerAction, skillBlocked, startBattle, type Battle } from '../src/domain/battle'
import { xpAtLevel } from '../src/domain/experience'
import { isProfile, newProfile, settleAttempt, startAttempt, type Profile } from '../src/domain/profile'

function prepared(): Profile {
  const profile = newProfile('Iara das Galerias', 'warrior', 'feminine')
  return { ...profile, hero: { ...profile.hero, xp: xpAtLevel(12) },
    completed: ['ruins', 'gate'], recruits: [{ id: 'sentry', slot: 0, level: 1 }, { id: 'bowman', slot: 4, level: 1 }],
    campaign: { ...profile.campaign, zones: { core: { clears: 1, stars: 2 } } } }
}

function finishRound(battle: Battle): Battle {
  while (battle.phase === 'resolution') battle = advanceBattle(battle).state
  return battle
}

function ready() {
  const profile = startAttempt(prepared(), 'drowned', 55, { floodgate: true })
  let battle = startBattle(profile)
  for (let action = 0; !battle.nucleus && action < 10; action++) {
    const attack = battle.skills[0]!
    battle = finishRound(playerAction(battle, attack.id, availableTargets(battle, attack)[0]!.id).state)
  }
  expect(battle.flood?.waveAt).toBe(battle.round)
  return { profile, battle }
}

describe('À Beira da Cheia', () => {
  it('valida a variante e libera a alavanca só quando o Patriarca anuncia a onda', () => {
    const profile = prepared()
    expect(startBattle(startAttempt(profile, 'drowned', 55)).skills.some(({ id }) => id === galleryFlood.skill)).toBe(false)
    expect(() => startAttempt(profile, 'drowned', 55, { challenge: true, floodgate: true })).toThrow('comportas')
    const variant = startAttempt(profile, 'drowned', 55, { floodgate: true })
    expect(isProfile(variant)).toBe(true)
    const battle = startBattle(variant)
    expect(() => playerAction(battle, galleryFlood.skill, 'hero')).toThrow('indisponível')
    expect(skillBlocked(ready().battle, battle.skills.find(({ id }) => id === galleryFlood.skill)!)).toBeNull()
  })

  it('atinge apenas a fileira anunciada e alterna a próxima enchente', () => {
    const { battle } = ready()
    const first = advanceBattle({ ...battle, phase: 'resolution', queue: [] })
    const firstHit = first.events.find(({ ability }) => ability === 'Enchente')
    expect(firstHit?.targets).toEqual(['hero', 'sentry'])
    expect(first.state.flood).toEqual({ waveAt: battle.round + galleryFlood.interval, rear: true, gateOpened: false })
    const second = advanceBattle({ ...first.state, round: first.state.flood!.waveAt, phase: 'resolution', queue: [] })
    const secondHit = second.events.find(({ ability }) => ability === 'Enchente')
    expect(secondHit?.targets).toEqual(['bowman'])
    expect(second.state.flood?.rear).toBe(false)
  })

  it('desvia a onda, expõe o Patriarca e concede o bônus uma única vez após vencer', () => {
    const { profile, battle } = ready()
    const used = playerAction(battle, galleryFlood.skill, 'hero').state
    expect(used.flood).toEqual({ waveAt: battle.round + galleryFlood.interval, rear: true, gateOpened: true })
    expect(used.units.find(({ id }) => id === 'nucleus')?.effects).toContainEqual({
      kind: 'marked', strength: galleryFlood.exposure, rounds: galleryFlood.exposureRounds,
    })
    let next = finishRound(used)
    if (next.phase === 'player') expect(() => playerAction(next, galleryFlood.skill, 'hero')).toThrow('indisponível')
    for (let action = 0; next.phase === 'player' && action < 12; action++) {
      next = finishRound(playerAction(next, 'strike', 'nucleus').state)
    }
    expect(next.phase).toBe('victory')
    const noBonus = settleAttempt(profile, next.attempt, 'defeat', 3000, battleScore(next))
    expect(noBonus.campaign.zones.drowned?.drained).toBeUndefined()
    const saved = settleAttempt(profile, next.attempt, 'victory', 3000, battleScore(next))
    expect(saved.campaign.zones.drowned?.drained).toBe(true)
    expect(saved.loot?.history[0]?.awards).toContainEqual({
      kind: 'stock', source: 'mission:gallery-floodgate', item: galleryFlood.reward, amount: 1,
    })
    expect(() => startAttempt(saved, 'drowned', 71, { floodgate: true })).toThrow('comportas')
  })
})
