import type { ClassId, Presentation } from './classes'

export const outfitCell = 512
export const outfitMotions = {
  warrior: ['warrior'],
  archer: ['shot', 'barrage'],
  mage: ['spark', 'rain'],
} as const satisfies Record<ClassId, readonly string[]>
export type OutfitMotion = typeof outfitMotions[ClassId][number]
export type OutfitPose = 'front' | 'back' | 'side' | 'attack'
export type OutfitVariant = `${ClassId}-${Presentation}`

export interface OutfitSprites extends Record<OutfitPose, string> {
  walk: string
  walkFront?: string
  walkBack?: string
  selection?: string
  motion: Partial<Record<OutfitMotion, string>>
}

interface Outfit {
  id: string
  variants: Partial<Record<OutfitVariant, OutfitSprites>>
}

const manifests = import.meta.glob<unknown>('./equipment-outfits/*.json', { eager: true, import: 'default' })
const variants = ['warrior', 'archer', 'mage'] as const
const forms = ['masculine', 'feminine'] as const
const poses = ['front', 'back', 'side', 'attack', 'walk'] as const

export function isOutfitId(value: unknown): value is string {
  return typeof value === 'string' && /^[a-z0-9][a-z0-9-]{0,59}$/.test(value)
}

function record(value: unknown): value is Record<string, unknown> {
  return !!value && typeof value === 'object' && !Array.isArray(value)
}

function file(value: unknown): value is string {
  return typeof value === 'string' && /^[a-z0-9][a-z0-9-]{0,119}\.webp$/.test(value)
}

function parseSprites(value: unknown, classId: ClassId): OutfitSprites | undefined {
  if (!record(value) || !poses.every((pose) => file(value[pose])) || !record(value.motion)) return
  if (['walkFront', 'walkBack', 'selection'].some((pose) => value[pose] !== undefined && !file(value[pose]))) return
  const motion = value.motion
  if (!outfitMotions[classId].every((key) => file(motion[key]))) return
  return value as unknown as OutfitSprites
}

export function outfitCatalog(data: Iterable<unknown>): ReadonlyMap<string, Outfit> {
  const result = new Map<string, Outfit>()
  for (const entry of data) {
    if (!record(entry) || !isOutfitId(entry.id) || !record(entry.variants) || result.has(entry.id)) continue
    const outfit: Outfit = { id: entry.id, variants: {} }
    for (const classId of variants) for (const form of forms) {
      const variant = `${classId}-${form}` as const
      const sprites = parseSprites(entry.variants[variant], classId)
      if (sprites) outfit.variants[variant] = sprites
    }
    if (Object.keys(outfit.variants).length) result.set(outfit.id, outfit)
  }
  return result
}

export const equipmentOutfits = outfitCatalog(Object.values(manifests))
