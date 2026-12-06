import { lobbyCapacity, lobbyCodePattern, lobbyHero, lobbyHistoryLimit, lobbyPath, lobbyPlayerIdPattern, lobbyPollMs, lobbyPose, lobbyTokenPattern,
  type LobbyCommand, type LobbyHero, type LobbyMessage, type LobbyPlayer, type LobbyPose, type LobbySnapshot } from './lobby-protocol'
import type { PlazaHero } from './plaza'
import { initialLobbyActivityView, readLobbySelection, type LobbyActivityView } from './lobby-activity'

const sessionKey = 'aurora-lobby-session'
interface Ticket { room: string; token: string; hero: string }
export interface LobbyState {
  phase: 'local' | 'connecting' | 'online' | 'reconnecting'
  room: string
  self: string
  leader: string
  players: LobbyPlayer[]
  messages: LobbyMessage[]
  activity: LobbyActivityView
  notice: string
  rewardParticipant?: boolean
  pending: boolean
}

const local: LobbyState = { phase: 'local', room: '', self: '', leader: '', players: [], messages: [],
  activity: initialLobbyActivityView, notice: '', pending: false }
export const lobbyAvailable = import.meta.env.MODE !== 'portable' && ['https:', 'http:'].includes(location.protocol)

function storedTicket(): Ticket | undefined {
  try {
    const saved = JSON.parse(sessionStorage.getItem(sessionKey) ?? 'null') as Partial<Ticket> | null
    if (typeof saved?.room === 'string' && lobbyCodePattern.test(saved.room) && typeof saved.token === 'string'
        && lobbyTokenPattern.test(saved.token) && typeof saved.hero === 'string') {
      return { room: saved.room, token: saved.token, hero: saved.hero }
    }
  } catch { /* The current visit can continue without storage. */ }
}

function heroKey(hero: PlazaHero): string {
  return JSON.stringify([hero.name.trim(), hero.classId, hero.presentation])
}

function saveTicket(ticket?: Ticket): void {
  try {
    if (ticket) sessionStorage.setItem(sessionKey, JSON.stringify(ticket))
    else sessionStorage.removeItem(sessionKey)
  } catch { /* Reload recovery requires session storage. */ }
}

class RequestError extends Error {
  constructor(message: string, readonly status: number) { super(message) }
}

async function send(body: object, keepalive = false): Promise<unknown> {
  const response = await fetch(new URL(lobbyPath.slice(1), document.baseURI), {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body),
    cache: 'no-store', keepalive, signal: keepalive ? undefined : AbortSignal.timeout(4000),
  })
  if (!response.headers.get('content-type')?.includes('application/json')) throw new Error('Servidor das salas indisponível.')
  const data = await response.json()
  if (!response.ok) throw new RequestError(typeof data?.error === 'string' ? data.error : 'Servidor das salas indisponível.', response.status)
  return data
}

function decode(value: unknown): LobbySnapshot {
  const data = value as Partial<LobbySnapshot> | null
  if (!data || typeof data.room !== 'string' || !lobbyCodePattern.test(data.room) || typeof data.self !== 'string'
      || !Array.isArray(data.players) || data.players.length > lobbyCapacity) throw new Error('Não foi possível ler a sala.')
  const players = data.players.map((entry): LobbyPlayer => {
    const hero = lobbyHero(entry)
    const pose = lobbyPose(entry)
    if (!hero || !pose || typeof entry.id !== 'string' || !lobbyPlayerIdPattern.test(entry.id)
        || !Number.isInteger(entry.slot) || entry.slot < 0 || entry.slot >= lobbyCapacity
        || typeof entry.connected !== 'boolean') throw new Error('Não foi possível ler os participantes.')
    return { ...hero, ...pose, id: entry.id, slot: entry.slot, connected: entry.connected, ready: entry.ready === true,
      emote: Number.isSafeInteger(entry.emote) ? entry.emote : undefined }
  })
  if (!players.some(({ id }) => id === data.self)) throw new Error('A sua sessão não está nesta sala.')
  const leader = players.some(({ id }) => id === data.leader) ? data.leader! : players[0]!.id
  const messages = Array.isArray(data.messages) ? data.messages.slice(-lobbyHistoryLimit).filter((entry) => entry
    && typeof entry.id === 'string' && typeof entry.text === 'string' && (entry.by === undefined || typeof entry.by === 'string')) : []
  const activity = data.activity && readLobbySelection(data.activity) ? data.activity : initialLobbyActivityView
  return { room: data.room, self: data.self, leader, players, messages, messageDelta: data.messageDelta === true, activity,
    rewardParticipant: data.rewardParticipant === true }
}

export class Lobby {
  state = local
  private generation = 0
  private ticket: Ticket | undefined
  private timer: number | undefined
  private queued: LobbyCommand | undefined
  private inFlight = false

  constructor(private readonly position: () => LobbyPose,
    private readonly changed: (state: LobbyState, place?: LobbyPose) => void) {}

  private show(state: LobbyState, place?: LobbyPose): void {
    this.state = state
    this.changed(state, place)
  }

  private connected(snapshot: LobbySnapshot, sent?: LobbyPose, notice = ''): void {
    const { messageDelta, messages, ...room } = snapshot
    const history = messageDelta && room.room === this.state.room
      ? [...this.state.messages, ...messages].slice(-lobbyHistoryLimit) : messages
    const own = room.players.find(({ id }) => id === room.self)!
    // Compare with the pose sent, since the local avatar may already have moved by the time the reply arrives.
    const correct = !sent || Math.hypot(own.x - sent.x, (own.y - sent.y) * 2 / 3) > .04
    this.show({ ...room, messages: history, phase: 'online', notice, pending: !!this.queued }, correct ? own : undefined)
  }

  private schedule(generation: number, delay = lobbyPollMs): void {
    this.timer = window.setTimeout(() => { void this.sync(generation) }, delay)
  }

  async open(hero: LobbyHero, code?: string): Promise<void> {
    if (!lobbyAvailable || this.state.phase !== 'local') return
    const room = code?.trim().toUpperCase()
    if (room !== undefined && !lobbyCodePattern.test(room)) {
      this.show({ ...local, notice: 'Digite um código de sala válido com oito caracteres.' })
      return
    }
    const token = Array.from(crypto.getRandomValues(new Uint8Array(16)), (byte) => byte.toString(16).padStart(2, '0')).join('')
    const generation = ++this.generation
    this.show({ ...local, phase: 'connecting', notice: 'Conectando à sala…' })
    try {
      const snapshot = decode(await send({ action: room ? 'join' : 'create', room, token, hero }))
      const ticket = { room: snapshot.room, token, hero: heroKey(hero) }
      if (generation !== this.generation) {
        void send({ room: ticket.room, token, action: 'leave' }, true).catch(() => {})
        return
      }
      this.ticket = ticket
      saveTicket(ticket)
      this.connected(snapshot)
      this.schedule(generation)
    } catch (cause) {
      if (generation === this.generation) this.show({ ...local,
        notice: cause instanceof RequestError ? cause.message : 'Não foi possível abrir a sala. Tente novamente.' })
    }
  }

  resume(hero: PlazaHero): void {
    if (!lobbyAvailable || this.state.phase !== 'local') return
    const saved = storedTicket()
    if (!saved) return
    if (saved.hero !== heroKey(hero)) {
      saveTicket()
      void send({ room: saved.room, token: saved.token, action: 'leave' }, true).catch(() => {})
      return
    }
    this.ticket = saved
    this.show({ ...local, phase: 'reconnecting', room: saved.room, notice: 'Reconectando à sala…' })
    void this.sync(++this.generation)
  }

  command(command: LobbyCommand): boolean {
    if (!this.ticket || this.state.phase !== 'online' || this.state.pending) return false
    this.queued = command
    this.show({ ...this.state, pending: true, notice: '' })
    if (!this.inFlight) {
      window.clearTimeout(this.timer)
      void this.sync(this.generation)
    }
    return true
  }

  private async sync(generation: number): Promise<void> {
    if (generation !== this.generation || !this.ticket || this.inFlight) return
    const { room, token } = this.ticket
    const command = this.queued
    this.queued = undefined
    this.inFlight = true
    const pose = this.state.phase === 'online' ? this.position() : undefined
    let delay = lobbyPollMs
    try {
      const cursor = this.state.messages.at(-1)?.id
      const snapshot = decode(await send({ room, token, pose, cursor, ...(command ?? { action: 'sync' }) }))
      if (generation !== this.generation) return
      this.connected(snapshot, pose, !command && this.state.phase === 'online' ? this.state.notice : '')
    } catch (cause) {
      if (generation !== this.generation) return
      if (cause instanceof RequestError && (cause.status === 410 || (!command && (cause.status === 403 || cause.status === 409)))) {
        this.ticket = undefined
        this.queued = undefined
        saveTicket()
        this.show({ ...local, notice: cause.message })
      } else if (command && cause instanceof RequestError && cause.status < 500) {
        this.show({ ...this.state, pending: false, notice: cause.message })
      } else {
        this.queued = undefined
        this.show({ ...this.state, phase: 'reconnecting', pending: false, notice: 'Reconectando à sala…' })
        delay = 1100
      }
    } finally {
      if (generation === this.generation) {
        this.inFlight = false
        if (this.ticket) this.schedule(generation, this.queued ? 0 : delay)
      }
    }
  }

  leave(): void {
    if (this.state.phase === 'local' && !this.state.notice) return
    this.generation++
    window.clearTimeout(this.timer)
    this.inFlight = false
    this.queued = undefined
    const ticket = this.ticket
    this.ticket = undefined
    saveTicket()
    this.show(local)
    if (ticket) void send({ room: ticket.room, token: ticket.token, action: 'leave' }, true).catch(() => {})
  }
}
