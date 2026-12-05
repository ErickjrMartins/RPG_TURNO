import { classIds } from '../content/classes'
import type { PlazaHero } from './plaza'
import { lobbySpawns, type Position } from './plaza-ground'

export const lobbyPath = '/api/lobby'
export const lobbyBodyLimit = 1024
export const lobbyCapacity = lobbySpawns.length
export const lobbyPollMs = 550
export const lobbyCodePattern = /^[0-9A-HJKMNP-TV-Z]{8}$/
export const lobbyTokenPattern = /^[0-9a-f]{32}$/

export interface LobbyPose extends Position { direction: 1 | -1 }
export interface LobbyPlayer extends PlazaHero, LobbyPose { id: string; slot: number; connected: boolean }
export interface LobbySnapshot { room: string; self: string; players: LobbyPlayer[] }

export function lobbyHero(value: unknown): PlazaHero | undefined {
  if (typeof value !== 'object' || value === null) return
  const { name, classId, presentation, level } = value as Partial<PlazaHero>
  if (typeof name !== 'string' || name.trim().length < 2 || name.length > 24 || /[\p{Cc}\u202a-\u202e\u2066-\u2069]/u.test(name)
      || !classId || !classIds.includes(classId) || (presentation !== 'masculine' && presentation !== 'feminine')
      || typeof level !== 'number' || !Number.isSafeInteger(level) || level < 1 || level > 9999) return
  return { name: name.trim(), classId, presentation, level }
}

export function lobbyPose(value: unknown): LobbyPose | undefined {
  if (typeof value !== 'object' || value === null) return
  const { x, y, direction } = value as Partial<LobbyPose>
  if (typeof x !== 'number' || typeof y !== 'number' || !Number.isFinite(x) || !Number.isFinite(y)
      || x < 0 || x > 1 || y < 0 || y > 1 || (direction !== 1 && direction !== -1)) return
  return { x, y, direction }
}
