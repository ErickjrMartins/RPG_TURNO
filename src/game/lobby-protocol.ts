import { classIds } from '../content/classes'
import { isOutfitId } from '../content/equipment-outfits'
import type { PlazaHero } from './plaza'
import { lobbySpawns, type Position } from './plaza-ground'
import type { LobbyActivityCommand, LobbyActivityView } from './lobby-activity'

export const lobbyPath = '/api/lobby'
export const lobbyBodyLimit = 1024
export const lobbyCapacity = lobbySpawns.length
export const lobbyPollMs = 550
export const lobbyChatLimit = 160
export const lobbyHistoryLimit = 24
export const lobbyEmoteMs = 2400
export const lobbyCodePattern = /^[0-9A-HJKMNP-TV-Z]{8}$/
export const lobbyTokenPattern = /^[0-9a-f]{32}$/
export const lobbyPlayerIdPattern = /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/

export interface LobbyPose extends Position { direction: 1 | -1 }
export interface LobbyHero extends PlazaHero { power?: number }
export interface LobbyPlayer extends LobbyHero, LobbyPose { id: string; slot: number; connected: boolean; ready: boolean; emote?: number }
export interface LobbyMessage { id: string; by?: string; text: string }
export interface LobbySnapshot {
  room: string; self: string; leader: string; players: LobbyPlayer[]; messages: LobbyMessage[]; messageDelta: boolean; activity: LobbyActivityView
  rewardParticipant?: boolean
}
export type LobbyCommand =
  | { action: 'ready'; ready: boolean; version: number }
  | { action: 'transfer' | 'remove'; target: string }
  | { action: 'chat'; text: string }
  | { action: 'emote' }
  | LobbyActivityCommand

export function lobbyChatText(value: unknown): string | undefined {
  if (typeof value !== 'string' || value.length > lobbyChatLimit || /[\p{Cc}\u202a-\u202e\u2066-\u2069]/u.test(value)) return
  return value.trim() || undefined
}

export function lobbyHero(value: unknown): LobbyHero | undefined {
  if (typeof value !== 'object' || value === null) return
  const { name, classId, presentation, level, power, outfit } = value as Partial<LobbyHero>
  if (typeof name !== 'string' || name.trim().length < 2 || name.length > 24 || /[\p{Cc}\u202a-\u202e\u2066-\u2069]/u.test(name)
      || !classId || !classIds.includes(classId) || (presentation !== 'masculine' && presentation !== 'feminine')
      || typeof level !== 'number' || !Number.isSafeInteger(level) || level < 1 || level > 9999
      || (power !== undefined && (!Number.isSafeInteger(power) || power < 0))) return
  return { name: name.trim(), classId, presentation, level, power, ...(isOutfitId(outfit) ? { outfit } : {}) }
}

export function lobbyPose(value: unknown): LobbyPose | undefined {
  if (typeof value !== 'object' || value === null) return
  const { x, y, direction } = value as Partial<LobbyPose>
  if (typeof x !== 'number' || typeof y !== 'number' || !Number.isFinite(x) || !Number.isFinite(y)
      || x < 0 || x > 1 || y < 0 || y > 1 || (direction !== 1 && direction !== -1)) return
  return { x, y, direction }
}
