import { lobbyBodyLimit, lobbyCapacity, lobbyChatText, lobbyCodePattern, lobbyEmoteMs, lobbyHero, lobbyHistoryLimit,
  lobbyPlayerIdPattern, lobbyPose, lobbyTokenPattern, type LobbyMessage, type LobbyPlayer, type LobbyPose, type LobbySnapshot } from '../game/lobby-protocol'
import { lobbyGround, lobbySpawns } from '../game/plaza-ground'
import { initialLobbyActivity, isLobbyActivityAction, lobbyActivityView, type LobbyActivity } from '../game/lobby-activity'
import { advanceLobbyActivity, LobbyActivityError, updateLobbyActivity } from './lobby-activity'

const awayMs = 8000
const reserveMs = 60_000
const heartbeatMs = 3000
const roomAlphabet = '0123456789ABCDEFGHJKMNPQRSTVWXYZ'

interface Member extends Omit<LobbyPlayer, 'connected' | 'ready'> {
  account: string
  token: string
  seenAt: number
  movedAt: number
  ready?: boolean
  leader?: boolean
  lastChat?: number
  lastEmote?: number
}
interface RoomState {
  messages?: LobbyMessage[]
  activity?: LobbyActivity
  rewardParticipants?: { id: string; account: string }[]
}
interface StoredRoom { revision: number; members: string; state: string }
interface Statement {
  bind(...args: Array<number | string>): Statement
  first<T>(): Promise<T | null>
  run(): Promise<unknown>
}
export interface LobbyDatabase { prepare(sql: string): Statement }

function response(result: object, status = 200): Response {
  return Response.json(result, { status, headers: { 'Cache-Control': 'private, no-store', 'X-Content-Type-Options': 'nosniff' } })
}

function present(member: Member, now: number): boolean {
  return now - member.seenAt < awayMs
}

function electLeader(members: Member[], now: number): Member | undefined {
  const current = members.find(({ leader }) => leader)
  if (current && present(current, now)) return current
  const ordered = [...members].sort((a, b) => a.slot - b.slot)
  return ordered.find((entry) => present(entry, now)) ?? current ?? ordered[0]
}

function snapshot(room: string, self: string, leader: string, members: Member[], state: RoomState, now: number, cursor?: unknown): Response {
  const players = members.map((member): LobbyPlayer => {
    const { id, slot, name, classId, presentation, level, power, outfit, x, y, direction, emote } = member
    const connected = present(member, now)
    return { id, slot, name, classId, presentation, level, power, outfit, x, y, direction, connected, ready: connected && member.ready === true,
      emote: connected && emote && emote + lobbyEmoteMs > now ? emote : undefined }
  }).sort((a, b) => a.slot - b.slot)
  const history = state.messages ?? []
  const offset = typeof cursor === 'string' ? history.findIndex(({ id }) => id === cursor) : -1
  return response({ room, self, leader, players, messages: history.slice(offset + 1), messageDelta: offset >= 0,
    activity: lobbyActivityView(state.activity ?? initialLobbyActivity, now),
    rewardParticipant: state.rewardParticipants?.some(({ id }) => id === self) } satisfies LobbySnapshot)
}

function appendMessage(state: RoomState, text: string, by?: string): RoomState {
  return { ...state, messages: [...state.messages ?? [], { id: crypto.randomUUID(), text, by }].slice(-lobbyHistoryLimit) }
}

async function readBody(request: Request): Promise<Record<string, unknown> | undefined> {
  const reader = request.body?.getReader()
  if (!reader) return
  const decoder = new TextDecoder('utf-8', { fatal: true })
  let size = 0
  let text = ''
  try {
    for (;;) {
      const { done, value } = await reader.read()
      if (done) break
      size += value.byteLength
      if (size > lobbyBodyLimit) { await reader.cancel(); return }
      text += decoder.decode(value, { stream: true })
    }
    const value: unknown = JSON.parse(text + decoder.decode())
    if (value && typeof value === 'object' && !Array.isArray(value)) return value as Record<string, unknown>
  } catch { /* A malformed message cannot change the room. */ }
}

function movedMember(member: Member, pose: LobbyPose | undefined, now: number): Member {
  const elapsed = now - member.movedAt
  const canMove = pose && elapsed >= 140
  if (!canMove && now - member.seenAt < heartbeatMs) return member
  if (!canMove) return { ...member, seenAt: now }
  const target = lobbyGround(pose.x, pose.y)
  const distance = Math.hypot(target.x - member.x, (target.y - member.y) * 2 / 3)
  if (distance < .0001 && member.direction === pose.direction && now - member.seenAt < heartbeatMs) return member
  const limit = .46 * Math.min(elapsed, 1000) / 1000 + .025
  const fraction = distance > limit ? limit / distance : 1
  const x = member.x + (target.x - member.x) * fraction
  const y = member.y + (target.y - member.y) * fraction
  return { ...member, x, y, direction: pose.direction, seenAt: now, movedAt: now, emote: distance > .002 ? undefined : member.emote }
}

// undefined enables the standalone server's token-based identity. null is an unauthenticated Sites request.
export async function handleLobby(request: Request, identity: string | null | undefined, db?: LobbyDatabase, clock = Date.now): Promise<Response> {
  if (identity === null || identity === '') return response({ error: 'Entre na sua conta para usar as salas.' }, 403)
  if (!db) return response({ error: 'Salas indisponíveis.' }, 503)
  if (request.method !== 'POST') return response({ error: 'Método indisponível.' }, 405)
  if (request.headers.get('origin') !== new URL(request.url).origin
      || !/^application\/json(?:\s*;|$)/i.test(request.headers.get('content-type') ?? '')) return response({ error: 'Origem inválida.' }, 403)
  const body = await readBody(request)
  const action = body?.action
  const token = body?.token
  const code = body?.room
  const ready = body?.ready
  const target = body?.target
  const chat = lobbyChatText(body?.text)
  const managing = action === 'transfer' || action === 'remove'
  const social = action === 'chat' || action === 'emote'
  const activityAction = isLobbyActivityAction(action)
  if (typeof token !== 'string' || !lobbyTokenPattern.test(token)
      || (action !== 'create' && action !== 'join' && action !== 'sync' && action !== 'leave' && action !== 'ready' && !managing && !social && !activityAction)
      || (action === 'ready' && typeof ready !== 'boolean')
      || (action === 'chat' && !chat)
      || (managing && (typeof target !== 'string' || !lobbyPlayerIdPattern.test(target)))
      || (action !== 'create' && (typeof code !== 'string' || !lobbyCodePattern.test(code)))) {
    return response({ error: 'Dados da sala inválidos.' }, 400)
  }
  const hero = lobbyHero(body?.hero)
  const pose = lobbyPose(body?.pose)
  if (((action === 'create' || action === 'join') && !hero) || (body?.pose !== undefined && !pose)) {
    return response({ error: 'Personagem ou posição inválida.' }, 400)
  }
  const account = identity ?? token
  const memberAt = (slot: number, now: number): Member => ({
    ...hero!, ...lobbySpawns[slot]!, slot, account, token, id: crypto.randomUUID(), direction: 1, seenAt: now, movedAt: now,
  })
  try {
    if (action === 'create') {
      const now = clock()
      await db.prepare('DELETE FROM lobby_rooms WHERE code IN (SELECT code FROM lobby_rooms WHERE expires_at <= ? LIMIT 32)').bind(now).run()
      const member = { ...memberAt(0, now), leader: true }
      const state = appendMessage({}, `${member.name} abriu a sala.`)
      for (let attempt = 0; attempt < 4; attempt++) {
        const room = Array.from(crypto.getRandomValues(new Uint8Array(8)), (byte) => roomAlphabet[byte % roomAlphabet.length]).join('')
        const created = await db.prepare(`INSERT INTO lobby_rooms (code, revision, expires_at, members, state) VALUES (?, 1, ?, ?, ?)
          ON CONFLICT DO NOTHING RETURNING revision`).bind(room, now + reserveMs, JSON.stringify([member]), JSON.stringify(state)).first()
        if (created) return snapshot(room, member.id, member.id, [member], state, now)
      }
      return response({ error: 'Não foi possível criar a sala. Tente novamente.' }, 503)
    }

    const room = code as string
    for (let attempt = 0; attempt < 10; attempt++) {
      const stored = await db.prepare('SELECT revision, members, state FROM lobby_rooms WHERE code = ?').bind(room).first<StoredRoom>()
      const now = clock()
      const previous = stored ? JSON.parse(stored.members) as Member[] : []
      let members = previous.filter(({ seenAt }) => now - seenAt < reserveMs)
      if (!stored || members.length === 0) return response({ error: 'A sala expirou ou não existe.' }, 410)
      const previousState: RoomState = JSON.parse(stored.state)
      let state = previousState
      const storedActivity = state.activity ?? initialLobbyActivity
      const activity = advanceLobbyActivity(storedActivity, now)
      if (activity !== storedActivity) state = { ...state, activity }
      const activityPhase = lobbyActivityView(activity, now).phase
      for (const expired of previous.filter((entry) => !members.includes(entry))) state = appendMessage(state, `${expired.name} saiu por inatividade.`)
      const leaderBefore = electLeader(members, now)?.id
      let own = members.find((entry) => entry.account === account)
      if (own && own.token !== token) return response({ error: 'Esta conta já tem uma sessão nesta sala.' }, 409)
      if (action === 'join' && !own) {
        if (activityPhase === 'opening' || activityPhase === 'active') return response({ error: 'Aguarde o grupo terminar a atividade.' }, 409)
        const slot = lobbySpawns.findIndex((_, index) => !members.some((entry) => entry.slot === index))
        if (slot === -1 || members.length >= lobbyCapacity) return response({ error: 'A sala está cheia.' }, 409)
        own = memberAt(slot, now)
        members.push(own)
        state = appendMessage(state, `${own.name} entrou na sala.`)
      }
      if (!own) return response({ error: 'Você não está mais nesta sala. Para voltar, entre com o código.' }, 410)
      const index = members.indexOf(own)
      let transfer: string | undefined
      if (action === 'leave') {
        members.splice(index, 1)
        state = appendMessage(state, `${own.name} saiu da sala.`)
      } else if (action === 'sync' || action === 'ready' || managing || social || activityAction) {
        if ((action === 'ready' || social || activityAction) && !present(own, now)) return response({ error: 'Reconecte antes de interagir com a sala.' }, 409)
        if (action === 'ready' && (activityPhase !== 'waiting' || (body?.version ?? 0) !== activity.version)) {
          return response({ error: 'A atividade mudou. Confira a seleção antes de confirmar.' }, 409)
        }
        if (managing) {
          if (leaderBefore !== own.id || !present(own, now)) return response({ error: 'Apenas o líder pode gerenciar o grupo.' }, 403)
          const guest = members.find(({ id }) => id === target && id !== own.id)
          if (!guest || (action === 'transfer' && !present(guest, now))) return response({ error: 'Este participante não está disponível.' }, 409)
          if (action === 'transfer') {
            transfer = guest.id
            state = appendMessage(state, `${guest.name} assumiu a liderança.`)
          } else {
            members.splice(members.indexOf(guest), 1)
            state = appendMessage(state, `${guest.name} foi removido da sala.`)
          }
        }
        let current = movedMember(own, pose, now)
        if (action === 'chat') {
          if (now - (own.lastChat ?? -Infinity) < 700) return response({ error: 'Aguarde um instante para enviar outra mensagem.' }, 429)
          state = appendMessage(state, chat!, own.name)
          current = { ...current, lastChat: now }
        } else if (action === 'emote') {
          if (now - (own.lastEmote ?? -Infinity) < lobbyEmoteMs) return response({ error: 'Aguarde antes de saudar novamente.' }, 429)
          current = { ...current, emote: now, lastEmote: now }
        }
        const isReady = action === 'ready' ? ready === true : present(own, now) && own.ready === true
        if (action === 'ready' && isReady !== (own.ready === true)) {
          state = appendMessage(state, isReady ? `${own.name} está pronto.` : `${own.name} cancelou a preparação.`)
        }
        members[members.indexOf(own)] = isReady === (own.ready === true) ? current : { ...current, ready: isReady }
        if (activityAction) {
          const update = updateLobbyActivity(activity, action, body!, current, members.filter((entry) => present(entry, now)),
            leaderBefore === own.id, now)
          if (update.activity !== activity) state = { ...state, activity: update.activity }
          if (action === 'launch' && identity && update.activity.run?.boss) {
            const participants = update.activity.run.participants
            state = { ...state, rewardParticipants: members.filter(({ id }) => participants.includes(id)).map(({ id, account }) => ({ id, account })) }
          } else if (action === 'reset') {
            state = { ...state, rewardParticipants: undefined }
          }
          if (update.resetReady) members = members.map((entry) => entry.ready ? { ...entry, ready: false } : entry)
          if (update.message) state = appendMessage(state, update.message)
        }
      }
      const retained = members.find((entry) => entry.id === leaderBefore && present(entry, now))
      const leader = transfer ?? retained?.id ?? electLeader(members, now)?.id ?? ''
      members = members.map((entry) => {
        const selected = entry.id === leader
        return selected === (entry.leader === true) ? entry : { ...entry, leader: selected }
      })
      if (state === previousState && previous.length === members.length && members.every((entry, i) => entry === previous[i])) {
        return snapshot(room, own.id, leader, members, state, now, body?.cursor)
      }
      const saved = members.length
        ? await db.prepare(`UPDATE lobby_rooms SET revision = revision + 1, expires_at = ?, members = ?, state = ?
          WHERE code = ? AND revision = ? RETURNING revision`).bind(Math.max(...members.map(({ seenAt }) => seenAt)) + reserveMs,
          JSON.stringify(members), JSON.stringify(state), room, stored.revision).first()
        : await db.prepare('DELETE FROM lobby_rooms WHERE code = ? AND revision = ? RETURNING revision').bind(room, stored.revision).first()
      if (saved) return action === 'leave' ? response({ left: true }) : snapshot(room, own.id, leader, members, state, now, body?.cursor)
    }
    return response({ error: 'A sala está ocupada. Tente novamente.' }, 503)
  } catch (cause) {
    if (cause instanceof LobbyActivityError) return response({ error: cause.message }, cause.status)
    return response({ error: 'Salas indisponíveis no momento.' }, 503)
  }
}
