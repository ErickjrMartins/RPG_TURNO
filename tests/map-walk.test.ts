import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { MapWalk } from '../src/game/map-walk'
import { lobbyGround } from '../src/game/plaza-ground'

let frame: FrameRequestCallback | undefined
let now: number

beforeEach(() => {
  frame = undefined
  now = 0
  vi.spyOn(performance, 'now').mockImplementation(() => now)
  vi.stubGlobal('requestAnimationFrame', (callback: FrameRequestCallback) => {
    frame = callback
    return 1
  })
  vi.stubGlobal('cancelAnimationFrame', () => { frame = undefined })
})

afterEach(() => {
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

function advance(ms: number): void {
  now += ms
  const queued = frame
  frame = undefined
  queued?.(now)
}

it('mantém velocidade por segundo em diferentes taxas de quadro e limita a diagonal à mesma velocidade', () => {
  const aspect = 2 / 3
  const origin = { x: .45, y: .64 }
  function distance(x: number, y: number, frames: number) {
    const walk = new MapWalk()
    let position = origin
    walk.steer(origin, aspect, () => ({ x, y }), lobbyGround, (next) => { position = next })
    for (let index = 0; index < frames; index++) advance(200 / frames)
    walk.stop()
    return Math.hypot(position.x - origin.x, (position.y - origin.y) * aspect)
  }
  const normal = distance(1, 0, 12)
  expect(normal).toBeGreaterThan(.07)
  expect(distance(1, 0, 6)).toBeCloseTo(normal, 8)
  expect(distance(1, 0, 24)).toBeCloseTo(normal, 8)
  expect(distance(1, -1, 12)).toBeCloseTo(normal, 8)
})

it('responde à troca de direção no quadro seguinte e corta saltos depois de uma pausa', () => {
  const walk = new MapWalk()
  let position = { x: .41, y: .60 }
  const direction = { x: 1, y: 0 }
  walk.steer(position, 2 / 3, () => direction, lobbyGround, (next) => { position = next })
  expect(position.x).toBeGreaterThan(.41)
  const beforeStall = position.x
  advance(2000)
  expect(position.x - beforeStall).toBeCloseTo(.017)
  const beforeTurn = position.x
  direction.x = -1
  advance(16)
  expect(position.x).toBeLessThan(beforeTurn)
  expect(walk.pose.direction).toBe(-1)

  const beforeStop = position
  walk.stop()
  advance(16)
  expect(position).toEqual(beforeStop)
  expect(walk.pose.frame).toBeNull()
})

it('encerra a animação no limite do chão e volta a andar na direção disponível', () => {
  const walk = new MapWalk()
  let position = lobbyGround(.81, .48)
  const direction = { x: 1, y: -1 }
  const update = vi.fn((next) => { position = next })
  walk.steer(position, 2 / 3, () => direction, lobbyGround, update)
  advance(16)
  expect(update).not.toHaveBeenCalled()
  expect(walk.pose.frame).toBeNull()

  direction.x = -1
  advance(16)
  expect(position.x).toBeLessThan(.81)
  expect(position.y).toBe(.48)
  expect(walk.pose.frame).not.toBeNull()
})
