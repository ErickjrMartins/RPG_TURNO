import { combatantArt } from '../assets'
import type { ClassId, Presentation } from '../content/classes'

export const walkAtlas = { frameWidth: 384, frameHeight: 384, columns: 4, rows: 3, frames: 12 }
export const walkTexture = (art: string) => `walk-${art}`
export const walkArt = (classId: ClassId, form: Presentation) => combatantArt(walkTexture(`${classId}-${form}`))

export function heroRestFacesLeft(classId: ClassId, form: Presentation): boolean {
  return form === 'feminine' && (classId === 'warrior' || classId === 'archer')
}
