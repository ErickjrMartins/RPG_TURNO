import { describe, expect, it } from 'vitest'
import { cisternCover } from '../src/content/campaign'
import { advanceBattle, availableTargets, battleScore, playerAction, startBattle, type Battle } from '../src/domain/battle'
import { xpAtLevel } from '../src/domain/experience'
import { isProfile, newProfile, settleAttempt, startAttempt, type Profile } from '../src/domain/profile'

function prepared(solo = false): Profile {
  const profile = newProfile('Iara da Cisterna', 'warrior', 'feminine')
  return { ...profile, hero: { ...profile.hero, xp: xpAtLevel(12) }, completed: ['ruins', 'gate'],
    recruits: solo ? [] : [{ id: 'sentry', slot: 0, level: 1 }, { id: 'bowman', slot: 4, level: 1 }],
    campaign: { ...profile.campaign, zones: { drowned: { clears: 1, stars: 2 } } } }
}

function act(battle: Battle, skill: string, target: string): Battle {
  battle = playerAction(battle, skill, target).state
  while (battle.phase === 'resolution') battle = advanceBattle(battle).state
  return battle
}

function warning(solo = false) {
  const profile = startAttempt(prepared(solo), 'mothvault', 91, { cisternCover: true })
  let battle = startBattle(profile)
  for (let turn = 0; !battle.cistern && turn < 10; turn++) {
    const attack = battle.skills[0]!
    battle = act(battle, attack.id, availableTargets(battle, attack)[0]!.id)
  }
  expect(battle.cistern?.strikeAt).toBe(battle.round)
  const mostVulnerable = battle.units.filter(({ team, hp }) => team === 'allies' && hp > 0)
    .sort((first, second) => first.defense - second.defense)[0]!
  expect(battle.cistern?.mark).toBe(mostVulnerable.id)
  if (!solo) expect(mostVulnerable.id).not.toBe('hero')
  return { profile, battle }
}

describe('Escamas do Véu', () => {
  it('restringe a cobertura à operação e à rodada anunciada', () => {
    const profile = prepared()
    expect(startBattle(startAttempt(profile, 'mothvault', 91)).skills.some(({ id }) => id === cisternCover.skill)).toBe(false)
    expect(() => startAttempt(profile, 'mothvault', 91, { cisternCover: true, challenge: true })).toThrow('cobertura')
    const attempt = startAttempt(profile, 'mothvault', 91, { cisternCover: true })
    expect(isProfile(attempt)).toBe(true)
    expect(isProfile({ ...attempt, pending: { ...attempt.pending, encounter: 'drowned' } })).toBe(false)
    expect(() => playerAction(startBattle(attempt), cisternCover.skill, 'hero')).toThrow('indisponível')
    const { battle } = warning()
    expect(() => playerAction(battle, cisternCover.skill, battle.cistern!.mark!)).toThrow('Alvo inválido')
    expect(() => playerAction(battle, cisternCover.skill, 'nucleus')).toThrow('Alvo inválido')
  })

  it('redireciona o golpe da Matriarca, deixa escudos absorverem o impacto e anuncia a próxima marca', () => {
    const { battle } = warning()
    const hero = battle.units.find(({ id }) => id === 'hero')!
    hero.effects.push({ kind: 'shield', strength: 100, rounds: 1 })
    const prepared = playerAction(battle, cisternCover.skill, 'hero').state
    expect(battle.cistern?.cover).toBeUndefined()
    const skipped = advanceBattle({ ...prepared, queue: ['nucleus'] })
    expect(skipped.events.some(({ kind }) => kind === 'damage')).toBe(false)
    const impact = advanceBattle(skipped.state)
    expect(impact.events.find(({ ability }) => ability === 'Estouro de Escamas')?.targets).toEqual(['hero'])
    expect(impact.events.find(({ kind }) => kind === 'damage')?.amount).toBe(0)
    expect(impact.state.cistern).toEqual({ strikeAt: battle.round + cisternCover.interval, protected: true })
    let next = impact.state
    while (next.round < battle.round + cisternCover.interval && next.phase === 'player') {
      next = advanceBattle({ ...next, phase: 'resolution', queue: [] }).state
    }
    expect(next.cistern?.mark).toBe(battle.cistern?.mark)
  })

  it('não muda o alvo sem aviso nem registra cobertura se ele cair antes do golpe', () => {
    const { battle } = warning()
    battle.units.find(({ id }) => id === battle.cistern?.mark)!.hp = 0
    const impact = advanceBattle({ ...battle, phase: 'resolution', queue: [] })
    expect(impact.events.some(({ kind }) => kind === 'damage')).toBe(false)
    expect(battleScore(impact.state).covered).toBe(false)
    expect(impact.state.cistern?.mark).toBeUndefined()
  })

  it('permite proteção solo e concede o bônus somente depois da vitória', () => {
    const { profile, battle } = warning(true)
    let next = act(battle, cisternCover.skill, 'hero')
    expect(battleScore(next).covered).toBe(true)
    for (let turn = 0; next.phase === 'player' && turn < 12; turn++) next = act(next, 'strike', 'nucleus')
    expect(next.phase).toBe('victory')
    const lost = settleAttempt(profile, next.attempt, 'defeat', 3000, battleScore(next))
    expect(lost.campaign.zones.mothvault?.covered).toBeUndefined()
    const saved = settleAttempt(profile, next.attempt, 'victory', 3000, battleScore(next))
    expect(isProfile(saved)).toBe(true)
    expect(saved.campaign.zones.mothvault?.covered).toBe(true)
    expect(saved.loot?.history[0]?.awards).toContainEqual({
      kind: 'stock', item: cisternCover.reward, amount: 1, source: 'mission:cistern-cover',
    })
    expect(() => startAttempt(saved, 'mothvault', 92, { cisternCover: true })).toThrow('cobertura')
    expect(startAttempt(saved, 'frostpath', 92).pending?.encounter).toBe('frostpath')
  })
})
