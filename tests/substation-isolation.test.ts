import { describe, expect, it } from 'vitest'
import { substationIsolation } from '../src/content/campaign'
import { advanceBattle, availableTargets, battleScore, initiative, playerAction, startBattle, type Battle } from '../src/domain/battle'
import { xpAtLevel } from '../src/domain/experience'
import { isProfile, newProfile, settleAttempt, startAttempt } from '../src/domain/profile'

const base = () => {
  const profile = newProfile('Jo de Alvor', 'warrior', 'feminine')
  return { ...profile, hero: { ...profile.hero, xp: xpAtLevel(12) }, completed: ['ruins', 'gate'] as const,
    campaign: { ...profile.campaign, zones: { watch: { clears: 1, stars: 2 }, hollow: { clears: 1, stars: 2 } } } }
}

function finishRound(battle: Battle) {
  while (battle.phase === 'resolution') battle = advanceBattle(battle).state
  return battle
}

function overload() {
  const seed = base()
  const profile = startAttempt({ ...seed, completed: [...seed.completed] }, 'core', 75, { isolation: true })
  let battle = startBattle(profile)
  for (let turn = 0; !battle.nucleus && turn < 10; turn++) {
    const target = availableTargets(battle, battle.skills[0]!)[0]!
    battle = finishRound(playerAction(battle, 'strike', target.id).state)
  }
  expect(battle.nucleus).toBe(true)
  battle.units.find(({ id }) => id === 'nucleus')!.hp = 1
  const next = playerAction(battle, 'strike', 'nucleus')
  expect(next.events.filter(({ kind }) => kind === 'summon').map(({ target }) => target)).toEqual(['relay-west', 'relay-east'])
  const alert = finishRound(next.state)
  return { profile, alert }
}

describe('Rede Contida', () => {
  it('mantém as expedições originais e valida a operação da Subestação', () => {
    const seed = base()
    const profile = { ...seed, completed: [...seed.completed] }
    expect(startBattle(startAttempt(profile, 'core', 75)).isolation).toBeUndefined()
    expect(() => startAttempt(profile, 'core', 75, { challenge: true, isolation: true })).toThrow('Subestação')
    expect(isProfile(startAttempt(profile, 'core', 75, { isolation: true }))).toBe(true)
  })

  it('mantém os relés ativos depois de um golpe fatal no núcleo e premia o isolamento antes do prazo', () => {
    const { profile, alert } = overload()
    expect(alert.isolation).toEqual({ phase: 'overload', deadline: alert.round + 1 })
    expect(alert.phase).toBe('player')
    expect(initiative(alert).some(({ id }) => id.startsWith('relay-'))).toBe(false)

    const first = finishRound(playerAction(alert, 'strike', 'relay-west').state)
    expect(first.isolation?.phase).toBe('overload')
    const final = finishRound(playerAction(first, 'strike', 'relay-east').state)
    expect(final.phase).toBe('victory')
    expect(final.isolation).toEqual({ phase: 'cut' })
    const saved = settleAttempt(profile, final.attempt, 'victory', 1200, battleScore(final))
    expect(saved.campaign.zones.core?.isolated).toBe(true)
    expect(saved.loot?.history[0]?.awards).toContainEqual({
      kind: 'stock', item: substationIsolation.reward, amount: 1, source: 'mission:substation-isolation',
    })
    expect(() => startAttempt(saved, 'core', 76, { isolation: true })).toThrow('Subestação')
  })

  it('descarrega o relé restante e permite outra tentativa do objetivo', () => {
    const { profile, alert } = overload()
    const first = finishRound(playerAction(alert, 'strike', 'relay-west').state)
    const hp = first.units[0]!.hp
    const last = advanceBattle({ ...first, phase: 'resolution', queue: [] })
    const damage = Math.round(first.units[0]!.maxHp * substationIsolation.dischargePerRelay)
    expect(last.state.units[0]?.hp).toBe(hp - damage)
    expect(last.state.isolation).toEqual({ phase: 'discharged' })
    expect(last.state.phase).toBe('victory')
    const saved = settleAttempt(profile, last.state.attempt, 'victory', 1200, battleScore(last.state))
    expect(saved.campaign.zones.core).toMatchObject({ clears: 1 })
    expect(saved.campaign.zones.core?.isolated).toBeUndefined()
    expect(startAttempt(saved, 'core', 76, { isolation: true }).pending?.isolation).toBe(true)
  })
})
