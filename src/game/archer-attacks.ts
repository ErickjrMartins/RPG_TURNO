import type Phaser from 'phaser'
import type { Presentation } from '../content/classes'
import type { Unit } from '../domain/battle'
import { playAttack, type AttackPlayback, type AttackPose } from './attack-playback'
import { pointFor } from './layout'

export const archerAttacks = ['shot', 'barrage'] as const
export type ArcherAttack = typeof archerAttacks[number]
export type ArcherCue = 'archer-charge' | 'archer-release' | 'archer-fall' | 'archer-impact'

export const archerAttackFrame = { frameWidth: 432, frameHeight: 256 }
export const archerAttackTexture = (spell: ArcherAttack, form: Presentation) => `archer-${spell}-${form}`

type Point = { x: number; y: number }
type Palette = { glow: number; edge: number; core: number }

const palettes: Record<Presentation, Palette> = {
  masculine: { glow: 0x386dff, edge: 0x8bdbff, core: 0xf6f4ff },
  feminine: { glow: 0x17b9fa, edge: 0x64eeff, core: 0xe1ffff },
}

const shotImpact = 645
const firstFall = 720
const secondFall = 825
const fallDuration = 245
const barrageImpact = secondFall + fallDuration
const releaseAt = 425
const secondRelease = releaseAt + 65
const impactTail = 175
const poseTimes = [0, 45, 85, 125, 165, 200, 235, 270, 305, 345, 385, releaseAt, 470, 520, 580, 650]
const poseAnchor = 193 / archerAttackFrame.frameWidth
const shotCues: readonly (readonly [time: number, cue: ArcherCue])[] = [
  [125, 'archer-charge'], [releaseAt, 'archer-release'],
]
const barrageCues: typeof shotCues = [
  ...shotCues, [secondRelease, 'archer-release'], [firstFall, 'archer-fall'], [secondFall, 'archer-fall'],
  [firstFall + fallDuration, 'archer-impact'],
]

function arrow(ink: Phaser.GameObjects.Graphics, from: Point, to: Point, progress: number, palette: Palette): void {
  const dx = to.x - from.x
  const dy = to.y - from.y
  const length = Math.hypot(dx, dy) || 1
  const x = from.x + dx * progress
  const y = from.y + dy * progress
  const ux = dx / length
  const uy = dy / length
  const tail = Math.min(66, 15 + progress * length)
  ink.lineStyle(13, palette.glow, 0.24)
  ink.lineBetween(x - ux * tail, y - uy * tail, x, y)
  ink.lineStyle(6, palette.edge, 0.66)
  ink.lineBetween(x - ux * tail * 0.82, y - uy * tail * 0.82, x, y)
  ink.lineStyle(2, palette.core, 0.96)
  ink.lineBetween(x - ux * 23, y - uy * 23, x, y)
  ink.fillStyle(palette.core, 0.96)
  ink.fillTriangle(x + ux * 5, y + uy * 5,
    x - ux * 9 - uy * 4, y - uy * 9 + ux * 4,
    x - ux * 9 + uy * 4, y - uy * 9 - ux * 4)
  for (let index = 1; index <= 3; index++) {
    const distance = index * tail / 4
    const offset = Math.sin(progress * 25 - index * 2) * index * 2.2
    ink.fillStyle(palette.edge, 0.72)
    ink.fillCircle(x - ux * distance + uy * offset, y - uy * distance - ux * offset, 1.8)
  }
}

function contact(ink: Phaser.GameObjects.Graphics, point: Point, time: number, color: Palette): void {
  const fade = time / impactTail
  if (fade < 0 || fade >= 1) return
  const { x, y } = point
  ink.fillStyle(color.glow, (1 - fade) * 0.27)
  ink.fillCircle(x, y, 10 + fade * 24)
  ink.lineStyle(2, color.edge, 1 - fade)
  ink.strokeCircle(x, y, 6 + fade * 27)
  for (let index = 0; index < 7; index++) {
    const angle = index * Math.PI * 2 / 7
    ink.fillStyle(color.core, 1 - fade)
    ink.fillCircle(x + Math.cos(angle) * 34 * fade, y + Math.sin(angle) * 34 * fade, 2)
  }
}

export function animateArcherAttack(
  scene: Phaser.Scene, sprite: Phaser.GameObjects.Image, spell: ArcherAttack, form: Presentation, target: Unit,
  speed: number, onImpact: () => void, onFinish: () => void, playCue?: (cue: ArcherCue) => void, outfitTexture?: string,
): AttackPlayback {
  const targetPoint = pointFor(target)
  const destination = { x: targetPoint.x, y: targetPoint.y - 77 }
  const muzzle = { x: sprite.x + sprite.displayHeight * 0.52, y: sprite.y - sprite.displayHeight * 0.69 }
  const palette = palettes[form]
  const impactAt = spell === 'shot' ? shotImpact : barrageImpact
  const cues = spell === 'shot' ? shotCues : barrageCues
  let cueIndex = 0
  const paintShot = (ink: Phaser.GameObjects.Graphics, time: number) => {
    if (time >= releaseAt && time < shotImpact) arrow(ink, muzzle, destination, (time - releaseAt) / (shotImpact - releaseAt), palette)
    contact(ink, destination, time - shotImpact, palette)
  }
  const paintBarrage = (ink: Phaser.GameObjects.Graphics, time: number) => {
    for (const [index, fall] of [firstFall, secondFall].entries()) {
      const launch = index === 0 ? releaseAt : secondRelease
      const exit = launch + 245
      const offset = index === 0 ? -13 : 13
      const hit = { x: destination.x + offset, y: destination.y + index * 8 }
      if (time >= launch && time < exit) {
        arrow(ink, muzzle, { x: muzzle.x + 104 + index * 42, y: -22 }, (time - launch) / (exit - launch), palette)
      }
      if (time >= fall && time < fall + fallDuration) {
        arrow(ink, { x: hit.x + offset * 2, y: -12 }, hit, Math.pow((time - fall) / fallDuration, 1.42), palette)
      }
      contact(ink, hit, time - fall - fallDuration, palette)
    }
  }
  const texture = archerAttackTexture(spell, form)
  const poses: AttackPose[] = poseTimes.map((time, index) => [time, texture, index, poseAnchor, false])
  poses.push([735])
  const paint = spell === 'shot' ? paintShot : paintBarrage
  return playAttack(scene, sprite, { duration: impactAt + impactTail, impactAt, poses }, speed,
    (ink, time) => {
      while (cues[cueIndex] && cues[cueIndex]![0] <= time) {
        const [at, cue] = cues[cueIndex++]!
        if (time - at < 90 || (cue === 'archer-charge' && time < releaseAt)) playCue?.(cue)
      }
      paint(ink, time)
    }, onImpact, onFinish, outfitTexture)
}
