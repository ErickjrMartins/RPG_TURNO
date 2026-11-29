import { baseName, plazaName } from '../content/city'
import { className, heroArt } from '../content/classes'
import { levelFor, type Profile } from '../domain/profile'
import type { PlazaState, Visitor } from '../game/plaza'
import { MapWalk, type WalkPose } from '../game/map-walk'
import type { Position } from '../game/plaza-ground'
import { poseMapHero, positionMapActor } from './map-avatar'

const visitorsWalking = new WeakMap<HTMLElement, { walk: MapWalk; position: Position; target: Position }>()

export function plazaView(): string {
  return `<section class="view-width base-screen plaza-screen" aria-labelledby="plaza-title">
    <button class="back" data-action="camp">← &nbsp; ${baseName}</button>
    <header class="base-head"><div><span class="eyebrow">${baseName}</span><h1 id="plaza-title">${plazaName}</h1></div>
      <span class="resource-chip" data-plaza-count>Visita local</span></header>
    <div class="plaza-layout">
      <div class="plaza-map panel">
        <button class="plaza-ground" data-action="plaza-move" aria-label="Mover na praça. Clique ou toque no chão ou use WASD e setas."></button>
        <div data-plaza-avatars aria-hidden="true"></div>
      </div>
      <section class="panel detail-panel" aria-label="Jogadores na praça">
        <h2>Viajantes</h2>
        <p>Clique ou toque no chão ou use WASD e setas para andar.</p>
        <p data-plaza-status role="status"></p>
        <button class="button primary" data-action="plaza-join">Entrar na praça online</button>
        <button class="small-button" data-action="plaza-leave" hidden>Sair da sessão online</button>
        <ul data-plaza-list class="plaza-travelers"></ul>
      </section>
    </div>
  </section>`
}

function avatar(entry: Visitor): HTMLElement {
  const node = document.createElement('span')
  node.className = 'plaza-avatar'
  node.dataset.visitor = entry.id
  const image = document.createElement('img')
  image.src = heroArt(entry.classId, entry.presentation)
  image.alt = ''
  const name = document.createElement('strong')
  name.textContent = entry.name
  node.append(name, image)
  return node
}

function paintVisitor(node: HTMLElement, entry: Visitor, aspect: number): void {
  const visitor = visitorsWalking.get(node)
  if (!visitor) {
    const walk = new MapWalk()
    visitorsWalking.set(node, { walk, position: entry, target: entry })
    positionMapActor(node, entry)
    poseMapHero(node, entry, walk.pose)
    return
  }
  if (entry.x === visitor.target.x && entry.y === visitor.target.y) return
  visitor.target = entry
  visitor.walk.move(visitor.position, entry, aspect, false, (position) => {
    if (!node.isConnected) { visitor.walk.stop(); return }
    visitor.position = position
    positionMapActor(node, position)
    poseMapHero(node, entry, visitor.walk.pose)
  })
}

export function paintPlaza(view: HTMLElement, profile: Profile, state: PlazaState, pose: WalkPose): void {
  const board = view.querySelector<HTMLElement>('[data-plaza-avatars]')!
  const count = view.querySelector('[data-plaza-count]')!
  const status = view.querySelector('[data-plaza-status]')!
  const joinButton = view.querySelector<HTMLButtonElement>('[data-action="plaza-join"]')!
  const leaveButton = view.querySelector<HTMLButtonElement>('[data-action="plaza-leave"]')!
  const list = view.querySelector('[data-plaza-list]')!
  const isOnline = state.phase === 'online'
  const local = { ...profile.hero, level: levelFor(profile.hero.xp), id: state.self || 'local', ...state.position }
  const visitors = [local, ...state.visitors.filter((entry) => entry.id !== state.self)]
  const existing = new Map([...board.querySelectorAll<HTMLElement>('[data-visitor]')].map((node) => [node.dataset.visitor, node]))
  const map = board.parentElement!
  const aspect = map.clientHeight / Math.max(1, map.clientWidth)
  for (const entry of visitors) {
    const node = existing.get(entry.id) ?? board.appendChild(avatar(entry))
    existing.delete(entry.id)
    const self = entry.id === local.id
    node.classList.toggle('self', self)
    if (self) {
      positionMapActor(node, entry)
      poseMapHero(node, entry, pose)
    } else paintVisitor(node, entry, aspect)
  }
  for (const node of existing.values()) node.remove()
  const badge = isOnline ? `${visitors.length} ${visitors.length === 1 ? 'jogador na praça' : 'jogadores na praça'}` : 'Visita local'
  const notice = state.notice || (isOnline ? 'Sessão online ativa.' : 'Ao entrar online, seu herói fica visível aos jogadores desta praça.')
  if (count.textContent !== badge) count.textContent = badge
  if (status.textContent !== notice) status.textContent = notice
  joinButton.hidden = isOnline
  joinButton.disabled = state.phase === 'connecting'
  joinButton.textContent = state.phase === 'connecting' ? 'Conectando…' : 'Entrar na praça online'
  leaveButton.hidden = !isOnline
  const names = visitors.map((entry) => `${entry.name}${entry.id === local.id ? ' (você)' : ''} · ${className(entry.classId, entry.presentation)} · Nv. ${entry.level}`)
  const namesKey = JSON.stringify(names)
  if (list.getAttribute('data-names') !== namesKey) {
    list.replaceChildren(...names.map((name) => {
      const item = document.createElement('li')
      item.textContent = name
      return item
    }))
    list.setAttribute('data-names', namesKey)
  }
}
