import type { ClassId } from '../content/classes'
import type { LobbySelection } from '../game/lobby-activity'
import { lobbyBoss, lobbyBossIntent, lobbyTechniques, type LobbyBossBattle, type LobbyBossId, type LobbyBossMove } from '../game/lobby-boss'

const fighterStats = {
  warrior: { hp: 112, attack: 36, support: 19 },
  archer: { hp: 88, attack: 44, support: 17 },
  mage: { hp: 96, attack: 38, support: 29 },
} as const

const encounterStats = {
  normal: { baseHp: 34, partyHp: 104, strike: 35, pulse: 17, rage: 8 },
  hard: { baseHp: 55, partyHp: 138, strike: 46, pulse: 23, rage: 10 },
} as const

type Difficulty = LobbySelection['difficulty']

export function startLobbyBoss(difficulty: Difficulty, online: { id: string; name: string; classId: ClassId }[], startsAt: number, kind: LobbyBossId = 'warden'): LobbyBossBattle {
  const { baseHp, partyHp } = encounterStats[difficulty]
  const hp = baseHp + partyHp * online.length
  return { kind, shield: kind === 'nest', hp, maxHp: hp, round: 1, deadline: startsAt + lobbyBoss.roundMs,
    party: online.map(({ id, name, classId }) => ({ id, name, classId, hp: fighterStats[classId].hp, maxHp: fighterStats[classId].hp })) }
}

function resolveRound(boss: LobbyBossBattle, difficulty: Difficulty, now: number): LobbyBossBattle {
  const intent = lobbyBossIntent(boss)
  const stats = encounterStats[difficulty]
  const party = boss.party.map((fighter) => ({ ...fighter }))
  const living = party.filter(({ hp }) => hp > 0)
  const channels = living.filter(({ move }) => move === 'unseal').length
  const shield = !!boss.shield && channels < 2
  const damage = shield ? 0 : Math.min(boss.hp, living.reduce((sum, fighter) =>
    sum + (fighter.move === 'attack' ? fighterStats[fighter.classId].attack
      : fighter.move === 'technique' && fighter.classId === 'archer' ? lobbyTechniques.archer.damage : 0), 0))
  const hp = boss.hp - damage
  let healing = 0
  let incoming = 0
  const fallen: string[] = []
  const bastion = living.some(({ classId, move }) => classId === 'warrior' && move === 'technique')
  for (const fighter of living) {
    if (fighter.move === 'technique' && fighter.classId === 'mage') {
      for (const ally of living) {
        const recovered = Math.min(ally.maxHp - ally.hp, lobbyTechniques.mage.heal)
        ally.hp += recovered
        healing += recovered
      }
    }
    if (fighter.move !== 'support') continue
    const target = living.filter(({ id }) => id !== fighter.id)
      .reduce<typeof fighter | undefined>((lowest, member) =>
        !lowest || member.hp / member.maxHp < lowest.hp / lowest.maxHp ? member : lowest, undefined) ?? fighter
    const recovered = Math.min(target.maxHp - target.hp, fighterStats[fighter.classId].support)
    target.hp += recovered
    healing += recovered
  }
  if (hp > 0) {
    const dissonance = boss.shield && shield && channels === 1
    const force = (intent.all || dissonance ? stats.pulse : stats.strike) + (intent.enraged ? stats.rage : 0)
    for (const fighter of living) {
      if (!intent.all && !dissonance && fighter.id !== intent.target?.id) continue
      const defended = fighter.move === 'guard' || fighter.move === undefined
      const hit = Math.min(fighter.hp, Math.ceil(force * (defended ? .38 : 1) * (bastion ? 1 - lobbyTechniques.warrior.reduction : 1)))
      fighter.hp -= hit
      incoming += hit
      if (!fighter.hp) fallen.push(fighter.name)
    }
  }
  return { ...boss, hp, shield, wonAt: hp === 0 ? now : undefined, round: boss.round + 1, deadline: now + lobbyBoss.roundMs,
    party: party.map((fighter) => ({ ...fighter, techniqueUsed: fighter.techniqueUsed || fighter.move === 'technique', move: undefined })),
    last: { number: boss.round, damage, healing, incoming, fallen } }
}

export function advanceLobbyBoss(boss: LobbyBossBattle, difficulty: Difficulty, now: number): LobbyBossBattle {
  return now >= boss.deadline ? resolveRound(boss, difficulty, now) : boss
}

export function submitLobbyBossMove(boss: LobbyBossBattle, difficulty: Difficulty, id: string, move: LobbyBossMove, now: number): LobbyBossBattle {
  const party = boss.party.map((fighter) => fighter.id === id ? { ...fighter, move, acted: true } : fighter)
  const next = { ...boss, party }
  return party.every((fighter) => fighter.hp === 0 || fighter.move) ? resolveRound(next, difficulty, now) : next
}
