import type { ClassId } from '../content/classes'

export const lobbyBoss = { name: 'Eco do Custódio', minPlayers: 2, roundMs: 15_000, durationMs: 180_000 }
export const lobbyNestBoss = { ...lobbyBoss, name: 'Sentinela da Ruptura', durationMs: 240_000 }
export type LobbyBossId = 'warden' | 'nest'
export const lobbyBossMoves = {
  attack: { name: 'Atacar', shortcut: '1', description: 'Cause dano ao chefe.' },
  guard: { name: 'Defender', shortcut: '2', description: 'Reduza o dano que chegar até você.' },
  technique: { name: 'Técnica de classe', shortcut: '5', description: 'Use a técnica da sua classe uma vez por batalha.' },
  unseal: { name: 'Romper selo', shortcut: '4', description: 'Sintonize o seu Abismo com o de um aliado para romper a barreira.' },
  support: { name: 'Amparar', shortcut: '3', description: 'Cure o aliado vivo com menos vida proporcional.' },
} as const
export type LobbyBossMove = keyof typeof lobbyBossMoves

export const lobbyTechniques = {
  warrior: { name: 'Bastião em Dupla', text: 'Protege todos os aliados de parte do dano nesta rodada.', reduction: .35 },
  archer: { name: 'Flecha do Limiar', text: 'Dispara uma flecha que causa dano extra quando a barreira está aberta.', damage: 64 },
  mage: { name: 'Coro de Contenção', text: 'Restaura a Vida de todos os aliados vivos.', heal: 14 },
} as const

export interface LobbyFighter {
  id: string
  name: string
  classId: ClassId
  hp: number
  maxHp: number
  move?: LobbyBossMove
  acted?: boolean
  techniqueUsed?: boolean
}

export interface LobbyBossRound {
  number: number
  damage: number
  healing: number
  incoming: number
  fallen: string[]
}

export interface LobbyBossBattle {
  kind?: LobbyBossId
  shield?: boolean
  wonAt?: number
  hp: number
  maxHp: number
  round: number
  deadline: number
  party: LobbyFighter[]
  last?: LobbyBossRound
}

export function isLobbyBossMove(value: unknown): value is LobbyBossMove {
  return typeof value === 'string' && Object.hasOwn(lobbyBossMoves, value)
}

export function lobbyBossIntent(boss: LobbyBossBattle) {
  const enraged = boss.hp * 2 <= boss.maxHp
  const all = boss.round % (enraged ? 2 : 3) === 0
  const living = boss.party.filter(({ hp }) => hp > 0)
  const target = all ? undefined : living.reduce<LobbyFighter | undefined>((lowest, fighter) =>
    !lowest || fighter.hp / fighter.maxHp < lowest.hp / lowest.maxHp ? fighter : lowest, undefined)
  return { enraged, all, target }
}
