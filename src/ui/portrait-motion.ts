import type { ClassId, Presentation } from '../content/classes'
import { combatantArt } from '../assets'
import { heroOutfit } from '../game/hero-appearance'
import { outfitCell } from '../content/equipment-outfits'

const filmedSize = 720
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
  const outfit = heroOutfit({ classId, presentation: form })
  const selection = outfit?.images.get('selection')
  if (outfit && !selection) return () => {}
  const size = selection ? outfitCell : filmedSize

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
      const sheet = selection ?? await (filmed ??= filmedPortrait(classId, form))
      if (request !== generation || preference.matches) return
      canvas.width = size
      canvas.height = size
      let previous = -1
      const first = performance.now()
      const draw = (now: number) => {
        const elapsed = Math.max(0, now - first)
        const frame = filmedFrame(elapsed)
        if (frame !== previous) {
          context.clearRect(0, 0, size, size)
          context.drawImage(sheet, frame % columns * size, Math.floor(frame / columns) * size, size, size, 0, 0, size, size)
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
