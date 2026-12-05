import { heroRestFacesLeft, walkArt, walkAtlas } from '../game/hero-walk'
import { heroArt } from '../content/classes'
import { MapWalk, type WalkPose } from '../game/map-walk'
import type { Position } from '../game/plaza-ground'
import type { PlazaHero } from '../game/plaza'

type Look = Pick<PlazaHero, 'classId' | 'presentation'>
interface WalkLayer { layer: HTMLElement; ready: boolean }

const layers = new WeakMap<HTMLElement, WalkLayer>()
const visitorsWalking = new WeakMap<HTMLElement, { walk: MapWalk; position: Position; target: Position; direction?: 1 | -1 }>()

export function mapAvatar(entry: Look & { id: string; name: string }): HTMLElement {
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

export function paintMapVisitor(node: HTMLElement, entry: Look & Position, aspect: number, direction?: 1 | -1): void {
  const visitor = visitorsWalking.get(node)
  if (!visitor) {
    const walk = new MapWalk()
    if (direction) walk.pose.direction = direction
    visitorsWalking.set(node, { walk, position: entry, target: entry, direction })
    positionMapActor(node, entry)
    poseMapHero(node, entry, walk.pose)
    return
  }
  visitor.direction = direction
  if (entry.x === visitor.target.x && entry.y === visitor.target.y) {
    if (direction && visitor.walk.pose.direction !== direction) {
      visitor.walk.pose.direction = direction
      poseMapHero(node, entry, visitor.walk.pose)
    }
    return
  }
  visitor.target = entry
  visitor.walk.move(visitor.position, entry, aspect, false, (position, finished) => {
    if (!node.isConnected) { visitor.walk.stop(); return }
    visitor.position = position
    if (finished && visitor.direction) visitor.walk.pose.direction = visitor.direction
    positionMapActor(node, position)
    poseMapHero(node, entry, visitor.walk.pose)
  })
}

function walkingLayer(actor: HTMLElement, look: Look): WalkLayer {
  const existing = layers.get(actor)
  if (existing) return existing
  const layer = document.createElement('span')
  layer.className = 'plaza-walk'
  const state = { layer, ready: false }
  layers.set(actor, state)
  actor.append(layer)
  const sheet = new Image()
  sheet.src = walkArt(look.classId, look.presentation)
  void sheet.decode().then(() => {
    layer.style.backgroundImage = `url("${sheet.src}")`
    layer.style.backgroundSize = `${walkAtlas.columns * 100}% ${walkAtlas.rows * 100}%`
    state.ready = true
  }).catch(() => {})
  return state
}

export function positionMapActor(actor: HTMLElement, position: Position): void {
  actor.style.left = `${position.x * 100}%`
  actor.style.top = `${position.y * 100}%`
  actor.style.zIndex = String(Math.round(position.y * 100))
}

export function poseMapHero(actor: HTMLElement, look: Look, pose: WalkPose): void {
  const walk = walkingLayer(actor, look)
  const left = pose.direction === -1
  const walking = pose.frame !== null && walk.ready
  actor.classList.toggle('map-walking', walking)
  actor.classList.toggle('map-faces-left', left)
  actor.classList.toggle('map-mirror-rest', left !== heroRestFacesLeft(look.classId, look.presentation))
  if (pose.frame !== null) {
    const x = pose.frame % walkAtlas.columns
    const y = Math.floor(pose.frame / walkAtlas.columns)
    walk.layer.style.backgroundPosition = `${x * 100 / (walkAtlas.columns - 1)}% ${y * 100 / (walkAtlas.rows - 1)}%`
  }
}
