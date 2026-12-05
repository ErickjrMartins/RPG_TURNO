import { dungeonDifficultyNames } from '../content/dungeon-modes'
import { lobbySpawns, type Position } from './plaza-ground'

export const lobbyMissions = {
  containment: { name: 'Ritual de Contenção', minPlayers: 1, seals: 4 },
  convergence: { name: 'Convergência das Fendas', minPlayers: 2, seals: 6 },
} as const
export const lobbyModes = {
  normal: { name: dungeonDifficultyNames.normal, extraSeals: 0, seconds: 90 },
  hard: { name: dungeonDifficultyNames.hard, extraSeals: 2, seconds: 55 },
} as const

export interface LobbySelection {
  mission: keyof typeof lobbyMissions
  difficulty: keyof typeof lobbyModes
}

export interface LobbyRun {
  id: string
  startsAt: number
  endsAt: number
  participants: string[]
  sealed: { node: number; by: string }[]
}

export interface LobbyActivity extends LobbySelection { version: number; run?: LobbyRun }
export type LobbyActivityPhase = 'waiting' | 'opening' | 'active' | 'complete' | 'expired'
export interface LobbyActivityView extends LobbyActivity { phase: LobbyActivityPhase; seconds: number }

export const initialLobbyActivity: LobbyActivity = { mission: 'containment', difficulty: 'normal', version: 0 }
export const initialLobbyActivityView: LobbyActivityView = { ...initialLobbyActivity, phase: 'waiting', seconds: 0 }

const sites: readonly Position[] = [
  ...lobbySpawns, { x: .50, y: .72 }, { x: .50, y: .50 }, { x: .22, y: .73 }, { x: .78, y: .73 },
]
export const lobbySealRadius = .073
export function lobbySealPositions(selection: LobbySelection): readonly Position[] {
  return sites.slice(0, lobbyMissions[selection.mission].seals + lobbyModes[selection.difficulty].extraSeals)
}

export function lobbySealDistance(from: Position, to: Position): number {
  return Math.hypot(from.x - to.x, (from.y - to.y) * 2 / 3)
}

export function readLobbySelection(value: unknown): LobbySelection | undefined {
  if (!value || typeof value !== 'object') return
  const { mission, difficulty } = value as Partial<LobbySelection>
  if (typeof mission === 'string' && Object.hasOwn(lobbyMissions, mission)
    && typeof difficulty === 'string' && Object.hasOwn(lobbyModes, difficulty)) return { mission, difficulty }
}

export function lobbyActivityView(state: LobbyActivity, now: number): LobbyActivityView {
  const { run } = state
  if (!run) return { ...state, phase: 'waiting', seconds: 0 }
  if (now < run.startsAt) return { ...state, phase: 'opening', seconds: Math.ceil((run.startsAt - now) / 1000) }
  if (run.sealed.length === lobbySealPositions(state).length) return { ...state, phase: 'complete', seconds: 0 }
  if (now >= run.endsAt) return { ...state, phase: 'expired', seconds: 0 }
  return { ...state, phase: 'active', seconds: Math.ceil((run.endsAt - now) / 1000) }
}

export type LobbyActivityAction = 'select' | 'launch' | 'seal' | 'reset'
export type LobbyActivityCommand =
  | { action: 'select'; selection: LobbySelection }
  | { action: 'launch'; version: number }
  | { action: 'seal'; run: string; node: number }
  | { action: 'reset'; run: string }

export function isLobbyActivityAction(value: unknown): value is LobbyActivityAction {
  return value === 'select' || value === 'launch' || value === 'seal' || value === 'reset'
}
