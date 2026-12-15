import { walkAtlas } from './hero-walk'
import type { Position } from './plaza-ground'

export interface WalkPose { direction: 1 | -1; frame: number | null; facing?: 'front' | 'back' | 'side' }

const walkSpeed = 0.34
const walkFrameMs = 80

export class MapWalk {
  private request: number | undefined
  private cycleStart = 0
  readonly pose: WalkPose = { direction: 1, frame: null }

  stop(): void {
    if (this.request !== undefined) cancelAnimationFrame(this.request)
    this.request = undefined
    this.pose.frame = null
  }

  move(from: Position, to: Position, aspect: number, fast: boolean, update: (position: Position, finished: boolean) => void): void {
    const started = performance.now()
    if (this.request === undefined) this.cycleStart = started
    this.stop()
    const dx = to.x - from.x
    const dy = to.y - from.y
    if (dx !== 0) this.pose.direction = dx < 0 ? -1 : 1
    const distance = Math.hypot(dx, dy * aspect)
    if (distance < 0.0001) {
      update(to, true)
      return
    }
    this.face(dx, dy * aspect)
    const duration = Math.max(fast ? 95 : 168, distance / (fast ? 0.90 : walkSpeed) * 1000)
    const paint = (now: number) => {
      const progress = Math.min(1, Math.max(0, (now - started) / duration))
      const finished = progress === 1
      this.pose.frame = finished ? null : this.walkFrame(now, fast ? 53 : walkFrameMs)
      this.request = finished ? undefined : requestAnimationFrame(paint)
      update(finished ? to : { x: from.x + dx * progress, y: from.y + dy * progress }, finished)
    }
    paint(started)
  }

  steer(from: Position, aspect: number, direction: () => Position, constrain: (x: number, y: number) => Position,
    update: (position: Position) => void): void {
    const started = performance.now()
    if (this.request === undefined) this.cycleStart = started
    this.stop()
    let position = from
    // A single short tap still gets one step, even before the first animation frame.
    let previous = started - 1000 / 60
    const paint = (now: number) => {
      const { x, y } = direction()
      const length = Math.hypot(x, y)
      // Cap elapsed time so a stalled frame cannot jump across the map.
      const seconds = Math.min(50, Math.max(0, now - previous)) / 1000
      previous = now
      const step = length === 0 ? 0 : walkSpeed * seconds / length
      const next = constrain(position.x + x * step, position.y + y * step / aspect)
      const moving = next.x !== position.x || next.y !== position.y
      const oldFrame = this.pose.frame
      const oldDirection = this.pose.direction
      const oldFacing = this.pose.facing
      if (x !== 0) this.pose.direction = x < 0 ? -1 : 1
      if (moving) this.face(x, y)
      if (!moving) this.cycleStart = now
      this.pose.frame = moving ? this.walkFrame(now, walkFrameMs) : null
      position = next
      this.request = requestAnimationFrame(paint)
      if (moving || oldFrame !== this.pose.frame || oldDirection !== this.pose.direction || oldFacing !== this.pose.facing) update(position)
    }
    paint(started)
  }

  private face(x: number, y: number): void {
    this.pose.facing = Math.abs(y) > Math.abs(x) ? (y < 0 ? 'back' : 'front') : 'side'
  }

  private walkFrame(now: number, frameMs: number): number {
    return Math.floor(Math.max(0, now - this.cycleStart) / frameMs) % walkAtlas.frames
  }
}
