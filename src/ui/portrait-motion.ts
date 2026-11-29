import type { ClassId, Presentation } from '../content/classes'
import { combatantArt } from '../assets'
import { fabricFrames, type Flex } from '../game/fabric-motion'

const looseEnds: Record<`${Exclude<ClassId, 'archer'>}-${Presentation}`, readonly Flex[]> = {
  'warrior-masculine': [[0.39, 0.66, 0.09, 0.12, 2.5], [0.35, 0.035, 0.10, 0.039, 1.3]],
  'warrior-feminine': [[0.37, 0.63, 0.10, 0.14, 2.8], [0.18, 0.12, 0.12, 0.096, 2.6]],
  'mage-masculine': [[0.15, 0.78, 0.15, 0.15, 3.1], [0.24, 0.23, 0.11, 0.089, 2.3]],
  'mage-feminine': [[0.15, 0.78, 0.15, 0.15, 3.3], [0.24, 0.18, 0.12, 0.078, 2.8]],
}

const proceduralColumns = 6
const frameCount = 24
const period = 3070
const filmedFrameCount = 16
const filmedFrameMs = 125

async function filmedPortrait(form: Presentation) {
  const sheet = new Image()
  sheet.src = combatantArt(`archer-selection-${form}-hd`)
  await sheet.decode()
  return { sheet, width: 720, height: 720, columns: 4 }
}

function filmedFrame(elapsed: number): number {
  const span = filmedFrameCount - 1
  const cycle = Math.floor(elapsed / filmedFrameMs) % (span * 2)
  return Math.min(cycle, span * 2 - cycle)
}

export function mountPortraitMotion(host: HTMLElement, classId: ClassId, form: Presentation, preference: MediaQueryList): () => void {
  const image = host.querySelector('img')
  const canvas = host.querySelector('canvas')
  const context = canvas?.getContext('2d')
  if (!image || !canvas || !context) return () => {}

  let generation = 0
  let frameRequest = 0
  let atlas: ReturnType<typeof fabricFrames>
  let filmed: ReturnType<typeof filmedPortrait> | undefined
  const sourceMotion = classId === 'archer'

  const getAtlas = async () => {
    if (classId === 'archer') return filmed ??= filmedPortrait(form)
    atlas ??= fabricFrames(image, looseEnds[`${classId}-${form}`], { height: 384, frames: frameCount, columns: proceduralColumns, rowPhase: 0 })
    return atlas && { ...atlas, columns: proceduralColumns }
  }

  const stop = () => {
    generation++
    cancelAnimationFrame(frameRequest)
    canvas.hidden = true
    host.classList.remove('is-animated', 'is-source-motion')
  }
  const start = async () => {
    const request = ++generation
    try {
      await image.decode()
      if (request !== generation || preference.matches) return
      const frames = await getAtlas()
      if (!frames || request !== generation || preference.matches) return
      const { sheet, width, height, columns } = frames
      canvas.width = width
      canvas.height = height
      let previous = -1
      const first = performance.now()
      const draw = (now: number) => {
        const elapsed = Math.max(0, now - first)
        const frame = sourceMotion ? filmedFrame(elapsed) : Math.floor((elapsed % period) / period * frameCount)
        if (frame !== previous) {
          context.clearRect(0, 0, width, height)
          context.drawImage(sheet, frame % columns * width, Math.floor(frame / columns) * height, width, height, 0, 0, width, height)
          previous = frame
        }
        frameRequest = requestAnimationFrame(draw)
      }
      draw(first)
      canvas.hidden = false
      host.classList.add('is-animated')
      host.classList.toggle('is-source-motion', sourceMotion)
    } catch {
      // Keep the original portrait visible if the browser cannot decode or draw the animation.
    }
  }
  const sync = () => {
    if (preference.matches) stop()
    else void start()
  }
  preference.addEventListener('change', sync)
  sync()
  return () => {
    stop()
    preference.removeEventListener('change', sync)
    if (atlas) {
      atlas.sheet.width = 0
      atlas.sheet.height = 0
      atlas = undefined
    }
  }
}
