import { walkAtlas } from './hero-walk'
import type { Position } from './plaza-ground'

export interface WalkPose { direction: 1 | -1; frame: number | null }

export class MapWalk {
  private request: number | undefined
  private cycleStart = 0
  private nextStepAt = 0
  readonly pose: WalkPose = { direction: 1, frame: null }

  stop(): void {
    if (this.request !== undefined) cancelAnimationFrame(this.request)
    this.request = undefined
    this.pose.frame = null
  }

  move(
    from: Position, to: Position, aspect: number, fast: boolean,
    update: (position: Position, finished: boolean) => void, onStep?: () => void,
  ): void {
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
    const duration = Math.max(fast ? 95 : 168, distance / (fast ? 0.90 : 0.34) * 1000)
    const frameMs = fast ? 53 : 80
    const paint = (now: number) => {
      const progress = Math.min(1, Math.max(0, (now - started) / duration))
      const finished = progress === 1
      this.pose.frame = finished ? null : Math.floor(Math.max(0, now - this.cycleStart) / frameMs) % walkAtlas.frames
      if (!finished && onStep && now >= this.nextStepAt) {
        this.nextStepAt = now + frameMs * walkAtlas.frames / 2
        onStep()
      }
      this.request = finished ? undefined : requestAnimationFrame(paint)
      update(finished ? to : { x: from.x + dx * progress, y: from.y + dy * progress }, finished)
    }
    paint(started)
  }
}
