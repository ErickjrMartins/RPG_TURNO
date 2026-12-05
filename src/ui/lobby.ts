import { assetUrl } from '../assets'
import { baseName, lobbyName } from '../content/city'
import { className, heroArt } from '../content/classes'
import type { Profile } from '../domain/profile'
import type { WalkPose } from '../game/map-walk'
import { lobbySpawns, type Position } from '../game/plaza-ground'
import { lobbyAvailable, type LobbyState } from '../game/lobby'
import { lobbyCapacity } from '../game/lobby-protocol'
import { safe } from './html'
import { mapAvatar, paintMapVisitor, poseMapHero, positionMapActor } from './map-avatar'

export function lobbyView(hero: Profile['hero']): string {
  const background = new URL(assetUrl('santuario-de-selamento.webp'), document.baseURI).href
  return `<section class="view-width base-screen lobby-screen" aria-labelledby="lobby-title">
    <button class="back" data-action="camp">← &nbsp; ${baseName}</button>
    <header class="base-head"><h1 id="lobby-title">${lobbyName}</h1></header>
    <div class="lobby-layout">
      <div class="plaza-map lobby-map panel" style="--lobby-art:url('${background}')">
        <button class="plaza-ground" data-action="lobby-move" aria-label="Mover no santuário" aria-describedby="lobby-controls"></button>
        <div class="lobby-portal-glow" aria-hidden="true"></div>
        ${lobbySpawns.map(({ x, y }, index) => `<span class="lobby-spawn" data-lobby-spawn="${index + 1}" aria-hidden="true"
          style="left:${x * 100}%;top:${y * 100}%"></span>`).join('')}
        <span class="plaza-avatar lobby-hero self" data-lobby-hero aria-hidden="true">
          <strong>${safe(hero.name)}</strong><img src="${heroArt(hero.classId, hero.presentation)}" alt="">
        </span>
        <div data-lobby-visitors></div>
      </div>
      <aside class="panel lobby-guide" aria-labelledby="lobby-portal-title">
        <div class="lobby-portal-status">
          <i aria-hidden="true"></i>
          <div><h2 id="lobby-portal-title">Portal Ritual</h2><p>Selado</p></div>
        </div>
        <p id="lobby-controls">Clique ou toque no piso. No teclado, mantenha WASD ou as setas pressionadas para caminhar.</p>
        ${lobbyAvailable ? `<section class="lobby-room" aria-labelledby="lobby-room-title">
          <h2 id="lobby-room-title">Sala multiplayer</h2>
          <div data-lobby-entry>
            <button class="button primary" data-action="lobby-create">Criar sala</button>
            <form id="lobby-join">
              <label for="lobby-room-code">Código da sala</label>
              <input id="lobby-room-code" name="room" maxlength="8" autocapitalize="characters" autocomplete="off" spellcheck="false" required>
              <button class="small-button" type="submit">Entrar</button>
            </form>
          </div>
          <div data-lobby-active hidden>
            <label for="lobby-share">Código para compartilhar</label>
            <input id="lobby-share" readonly>
            <p data-lobby-count></p>
            <button class="small-button" data-action="lobby-leave">Sair da sala</button>
          </div>
          <p data-lobby-notice role="status"></p>
        </section>` : ''}
      </aside>
    </div>
  </section>`
}

export function paintLobby(view: HTMLElement, hero: Profile['hero'], position: Position, pose: WalkPose): void {
  const actor = view.querySelector<HTMLElement>('[data-lobby-hero]')!
  positionMapActor(actor, position)
  poseMapHero(actor, hero, pose)
}

export function paintLobbyRoom(view: HTMLElement, state: LobbyState): void {
  const board = view.querySelector<HTMLElement>('[data-lobby-visitors]')!
  const map = board.parentElement!
  const self = map.querySelector<HTMLElement>('[data-lobby-hero]')!
  const own = state.players.find(({ id }) => id === state.self)
  if (own) self.dataset.lobbySlot = String(own.slot)
  else delete self.dataset.lobbySlot
  const existing = new Map([...board.querySelectorAll<HTMLElement>('[data-visitor]')].map((node) => [node.dataset.visitor, node]))
  const aspect = map.clientHeight / Math.max(1, map.clientWidth)
  for (const entry of state.players) {
    if (entry.id === state.self) continue
    const node = existing.get(entry.id) ?? board.appendChild(mapAvatar(entry))
    existing.delete(entry.id)
    node.classList.add('lobby-hero')
    node.dataset.lobbySlot = String(entry.slot)
    node.classList.toggle('lobby-away', !entry.connected)
    node.title = `${entry.name} · ${className(entry.classId, entry.presentation)} · Nv. ${entry.level}${entry.connected ? '' : ' · Desconectado'}`
    const label = node.querySelector('strong')!
    const text = entry.connected ? entry.name : `${entry.name} · ausente`
    if (label.textContent !== text) label.textContent = text
    paintMapVisitor(node, entry, aspect, entry.direction)
  }
  for (const node of existing.values()) node.remove()
  if (!lobbyAvailable) return
  const entry = view.querySelector<HTMLElement>('[data-lobby-entry]')!
  const active = view.querySelector<HTMLElement>('[data-lobby-active]')!
  entry.hidden = !!state.room
  active.hidden = !state.room
  for (const field of entry.querySelectorAll('button, input')) (field as HTMLButtonElement | HTMLInputElement).disabled = state.phase === 'connecting'
  const code = active.querySelector('input')!
  if (code.value !== state.room) code.value = state.room
  const count = active.querySelector('[data-lobby-count]')!
  const online = state.players.filter(({ connected }) => connected).length
  const reserved = state.players.length - online
  const players = state.players.length ? `${online}/${lobbyCapacity} online${reserved ? ` · ${reserved} em reconexão` : ''}` : ''
  if (count.textContent !== players) count.textContent = players
  const notice = view.querySelector('[data-lobby-notice]')!
  const message = state.notice || (state.room ? 'Sala conectada.' : '')
  if (notice.textContent !== message) notice.textContent = message
}
