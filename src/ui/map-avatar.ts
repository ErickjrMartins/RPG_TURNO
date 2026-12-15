import { heroRestFacesLeft, walkArt, walkAtlas } from '../game/hero-walk'
import { heroOutfit, heroVisualArt, type HeroLook } from '../game/hero-appearance'
import { MapWalk, type WalkPose } from '../game/map-walk'
import type { Position } from '../game/plaza-ground'

interface WalkLayer { layer: HTMLElement; ready: boolean; source: string }

const layers = new WeakMap<HTMLElement, WalkLayer>()
const visitorsWalking = new WeakMap<HTMLElement, { walk: MapWalk; position: Position; target: Position; direction?: 1 | -1 }>()

export function mapAvatar(entry: HeroLook & { id: string; name: string }): HTMLElement {
  const node = document.createElement('span')
  node.className = 'plaza-avatar'
  node.dataset.visitor = entry.id
  const image = document.createElement('img')
  image.src = heroVisualArt(entry, 'side')
  image.alt = ''
  const name = document.createElement('strong')
  name.textContent = entry.name
  node.append(name, image)
  return node
}

export function paintMapVisitor(node: HTMLElement, entry: HeroLook & Position, aspect: number, direction?: 1 | -1): void {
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
    if (direction) visitor.walk.pose.direction = direction
    poseMapHero(node, entry, visitor.walk.pose)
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

function walkingLayer(actor: HTMLElement, source: string): WalkLayer {
  const existing = layers.get(actor)
  if (existing?.source === source) return existing
  const layer = existing?.layer ?? document.createElement('span')
  layer.className = 'plaza-walk'
  const state = { layer, ready: false, source }
  layers.set(actor, state)
  if (!existing) actor.append(layer)
  const sheet = new Image()
  sheet.src = source
  void sheet.decode().then(() => {
    if (layers.get(actor) !== state) return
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

export function poseMapHero(actor: HTMLElement, look: HeroLook, pose: WalkPose): void {
  const outfit = heroOutfit(look)
  const facing = outfit ? pose.facing ?? 'side' : 'side'
  const image = actor.querySelector('img')!
  const idle = heroVisualArt(look, facing)
  if (image.getAttribute('src') !== idle) image.src = idle
  const part = facing === 'front' ? 'walkFront' : facing === 'back' ? 'walkBack' : 'walk'
  const source = outfit ? outfit.images.get(part)?.src : walkArt(look.classId, look.presentation)
  const walk = source ? walkingLayer(actor, source) : undefined
  const left = facing === 'side' && pose.direction === -1
  const walking = pose.frame !== null && !!walk?.ready
  actor.classList.toggle('map-walking', walking)
  actor.classList.toggle('map-faces-left', left)
  actor.classList.toggle('map-mirror-rest', left !== (!outfit && heroRestFacesLeft(look.classId, look.presentation)))
  if (pose.frame !== null && walk) {
    const x = pose.frame % walkAtlas.columns
    const y = Math.floor(pose.frame / walkAtlas.columns)
    walk.layer.style.backgroundPosition = `${x * 100 / (walkAtlas.columns - 1)}% ${y * 100 / (walkAtlas.rows - 1)}%`
  }
}
