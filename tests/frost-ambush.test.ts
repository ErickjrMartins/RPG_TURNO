import { describe, expect, it } from 'vitest'
import { frostAmbush } from '../src/content/campaign'
import { advanceBattle, availableTargets, battleScore, playerAction, startBattle, type Battle } from '../src/domain/battle'
import { xpAtLevel } from '../src/domain/experience'
import { isProfile, newProfile, settleAttempt, startAttempt, type Profile } from '../src/domain/profile'

function prepared(): Profile {
  const profile = newProfile('Iara das Coberturas', 'warrior', 'feminine')
  return { ...profile, hero: { ...profile.hero, xp: xpAtLevel(13) }, completed: ['ruins', 'gate'],
    campaign: { ...profile.campaign, zones: { mothvault: { clears: 1, stars: 2 } } } }
}

function begin() {
  return startAttempt(prepared(), 'frostpath', 91, { frostAmbush: true })
}

function finishRound(battle: Battle): Battle {
  while (battle.phase === 'resolution') battle = advanceBattle(battle).state
  return battle
}

function warning() {
  const profile = begin()
  let battle = startBattle(profile)
  for (let turn = 0; !battle.ambush && turn < 10; turn++) {
    const attack = battle.skills[0]!
    battle = finishRound(playerAction(battle, attack.id, availableTargets(battle, attack)[0]!.id).state)
  }
  expect(battle.ambush).toEqual({ leapAt: battle.round, slot: 1, dodged: false })
  return { profile, battle }
}

describe('Passos na Geada', () => {
  it('valida a variante e mantém o comando indisponível antes do aviso', () => {
    const profile = prepared()
    const normal = startBattle(startAttempt(profile, 'frostpath', 91))
    expect(normal.skills.some(({ id }) => id === frostAmbush.skill)).toBe(false)
    expect(normal.units.filter(({ team }) => team === 'enemies')).toHaveLength(3)
    expect(() => startAttempt(profile, 'frostpath', 91, { frostAmbush: true, challenge: true })).toThrow('Cobertura')
    const pending = begin()
    expect(isProfile(pending)).toBe(true)
    expect(isProfile({ ...pending, pending: { ...pending.pending, encounter: 'mothvault' } })).toBe(false)
    const operation = startBattle(pending)
    expect(operation.units.filter(({ team }) => team === 'enemies').map(({ art, category }) => ({ art, category }))).toEqual([
      { art: 'frostcat', category: 'common' }, { art: 'glacier', category: 'miniBoss' },
    ])
    expect(() => playerAction(operation, frostAmbush.skill, 'hero')).toThrow('indisponível')
  })

  it('prende o salto à posição anunciada e substitui o ataque normal do chefe', () => {
    const { battle } = warning()
    const played = playerAction(battle, 'strike', 'nucleus').state
    const leap = advanceBattle(played)
    expect(leap.events.filter(({ kind }) => kind === 'action').map(({ ability, targets }) => ({ ability, targets })))
      .toEqual([{ ability: 'Salto de Emboscada', targets: ['hero'] }])
    expect(leap.events.some(({ amount }) => amount && amount > 0)).toBe(true)
    expect(leap.state.ambush).toEqual({ leapAt: battle.round + frostAmbush.interval, dodged: false })
  })

  it('move apenas o alvo ameaçado para uma posição livre e abre uma janela de ataque', () => {
    const { battle } = warning()
    const hero = battle.units[0]!
    battle.units.push({ ...hero, id: 'sentry', name: 'Sentinela', slot: 4, hp: 0 })
    expect(() => playerAction(battle, frostAmbush.skill, 'nucleus')).toThrow('Alvo inválido')
    expect(() => playerAction(battle, frostAmbush.skill, 'sentry')).toThrow('Alvo inválido')
    const moved = playerAction(battle, frostAmbush.skill, 'hero').state
    expect(hero.slot).toBe(1)
    expect(moved.units.find(({ id }) => id === 'hero')?.slot).toBe(3)
    expect(moved.ambush?.slot).toBe(1)
    const leap = advanceBattle(moved)
    expect(leap.events.some(({ kind }) => kind === 'damage')).toBe(false)
    expect(leap.state.units.find(({ id }) => id === 'nucleus')?.effects).toContainEqual({
      kind: 'marked', strength: frostAmbush.exposure, rounds: frostAmbush.exposureRounds,
    })
    expect(leap.state.ambush).toEqual({ leapAt: battle.round + frostAmbush.interval, dodged: true })
    const after = finishRound(leap.state)
    expect(after.units[0]?.slot).toBe(3)
    expect(() => playerAction(after, frostAmbush.skill, 'hero')).toThrow('indisponível')
  })

  it('prioriza a retaguarda e mantém o alvo preso ao chão até o próximo aviso', () => {
    const { battle } = warning()
    const hero = battle.units[0]!
    battle.units.push({ ...hero, id: 'bowman', name: 'Besteiro', slot: 4 })
    // Skip the current leap with an empty threatened position and leave both allies alive.
    battle.ambush = { ...battle.ambush!, slot: 2 }
    let state = finishRound({ ...battle, phase: 'resolution', queue: ['nucleus'] })
    expect(battleScore(state).dodged).toBe(false)
    while (state.round < battle.round + frostAmbush.interval) {
      state = advanceBattle({ ...state, phase: 'resolution', queue: [] }).state
    }
    expect(state.ambush?.slot).toBe(4)
    const command = state.skills.find(({ id }) => id === frostAmbush.skill)!
    expect(availableTargets(state, command).map(({ id }) => id)).toEqual(['bowman'])
    const used = playerAction(state, command.id, 'bowman').state
    expect(used.units.find(({ id }) => id === 'bowman')?.slot).toBe(0)
    expect(used.ambush?.slot).toBe(4)
  })

  it('registra o bônus uma única vez após a vitória e libera a Torre', () => {
    const { profile, battle } = warning()
    let next = finishRound(playerAction(battle, frostAmbush.skill, 'hero').state)
    for (let turn = 0; next.phase === 'player' && turn < 12; turn++) {
      next = finishRound(playerAction(next, 'strike', 'nucleus').state)
    }
    expect(next.phase).toBe('victory')
    expect(settleAttempt(profile, next.attempt, 'defeat', 3000, battleScore(next)).campaign.zones.frostpath?.dodged).toBeUndefined()
    const saved = settleAttempt(profile, next.attempt, 'victory', 3000, battleScore(next))
    expect(isProfile(saved)).toBe(true)
    expect(saved.campaign.zones.frostpath?.dodged).toBe(true)
    expect(saved.loot?.history[0]?.awards).toContainEqual({
      kind: 'stock', source: 'mission:frost-ambush', item: frostAmbush.reward, amount: 1,
    })
    expect(() => startAttempt(saved, 'frostpath', 92, { frostAmbush: true })).toThrow('Cobertura')
    expect(startAttempt(saved, 'observatory', 92).pending?.encounter).toBe('observatory')
  })
})
