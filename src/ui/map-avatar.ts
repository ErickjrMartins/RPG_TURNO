import { heroRestFacesLeft, walkArt, walkAtlas } from '../game/hero-walk'
import type { WalkPose } from '../game/map-walk'
import type { Position } from '../game/plaza-ground'
import type { PlazaHero } from '../game/plaza'

type Look = Pick<PlazaHero, 'classId' | 'presentation'>
interface WalkLayer { layer: HTMLElement; ready: boolean }

const layers = new WeakMap<HTMLElement, WalkLayer>()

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
