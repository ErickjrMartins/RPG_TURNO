import type { ClassId, Presentation } from '../content/classes'
import { combatantArt } from '../assets'

const width = 720
const height = 720
const columns = 4
const filmedFrameCount = 16
const filmedFrameMs = 125

async function filmedPortrait(classId: ClassId, form: Presentation) {
  const sheet = new Image()
  const refined = (classId === 'mage' && form === 'feminine') || (classId === 'warrior' && form === 'masculine')
  const suffix = refined ? 'refined' : 'hd'
  sheet.src = combatantArt(`${classId}-selection-${form}-${suffix}`)
  await sheet.decode()
  return sheet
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
  let filmed: ReturnType<typeof filmedPortrait> | undefined

  const stop = () => {
    generation++
    cancelAnimationFrame(frameRequest)
    canvas.hidden = true
    host.classList.remove('is-animated')
  }
  const start = async () => {
    const request = ++generation
    try {
      await image.decode()
      if (request !== generation || preference.matches) return
      const sheet = await (filmed ??= filmedPortrait(classId, form))
      if (request !== generation || preference.matches) return
      canvas.width = width
      canvas.height = height
      let previous = -1
      const first = performance.now()
      const draw = (now: number) => {
        const elapsed = Math.max(0, now - first)
        const frame = filmedFrame(elapsed)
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
  }
}
