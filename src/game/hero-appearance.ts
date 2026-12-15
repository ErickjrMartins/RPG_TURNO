import { assetUrl } from '../assets'
import { heroArt, type ClassId, type Presentation } from '../content/classes'
import { equipmentOutfits, outfitCell, outfitMotions, type OutfitMotion, type OutfitPose, type OutfitSprites } from '../content/equipment-outfits'
import type { Profile } from '../domain/profile'
import { walkAtlas } from './hero-walk'

export interface HeroLook {
  classId: ClassId
  presentation: Presentation
  outfit?: string
  previousOutfits?: readonly string[]
}

type SpritePart = OutfitPose | 'walk' | 'walkFront' | 'walkBack' | 'selection' | OutfitMotion
const poses = ['front', 'back', 'side', 'attack'] as const
export interface LoadedOutfit {
  key: string
  id: string
  sprites: OutfitSprites
  images: ReadonlyMap<SpritePart, HTMLImageElement>
}

const loading = new Map<string, LoadedOutfit | null>()
export const heroAppearanceEvents = new EventTarget()

export function profileLook(profile: Profile): Profile['hero'] & HeroLook {
  const { hero, relicary } = profile
  return {
    ...hero,
    outfit: relicary.relics.find(({ key }) => key === relicary.slots.mantle)?.id,
    previousOutfits: relicary.slots.mantle ? relicary.mantleLooks : undefined,
  }
}

function loadOutfit(id: string, look: HeroLook, sprites: OutfitSprites, key: string): void {
  if (typeof Image === 'undefined') return
  loading.set(key, null)
  const clips = outfitMotions[look.classId]
  const files: [SpritePart, string, number, number][] = [
    ...poses.map((pose): [OutfitPose, string, number, number] => [pose, sprites[pose], 1, 1]),
    ['walk', sprites.walk, walkAtlas.columns, walkAtlas.rows],
    ...clips.map((clip): [OutfitMotion, string, number, number] => [clip, sprites.motion[clip]!, 4, 4]),
  ]
  for (const direction of ['walkFront', 'walkBack'] as const) {
    if (sprites[direction]) files.push([direction, sprites[direction], walkAtlas.columns, walkAtlas.rows])
  }
  if (sprites.selection) files.push(['selection', sprites.selection, 4, 4])
  void Promise.all(files.map(async ([part, file, columns, rows]) => {
    const image = new Image()
    image.src = assetUrl(file)
    await image.decode()
    if (image.naturalWidth !== columns * outfitCell || image.naturalHeight !== rows * outfitCell) {
      throw new Error('Dimensões do conjunto visual incompatíveis.')
    }
    return [part, image] as const
  })).then((images) => {
    loading.set(key, { key, id, sprites, images: new Map(images) })
    heroAppearanceEvents.dispatchEvent(new Event('ready'))
  }).catch(() => {
    // The set remains unavailable for this session. Keep a ready fallback as a whole.
  })
}

export function heroOutfit(look: HeroLook): LoadedOutfit | undefined {
  const variant = `${look.classId}-${look.presentation}` as const
  for (const id of new Set([look.outfit, ...(look.previousOutfits ?? []), 'base'])) {
    if (!id) continue
    const sprites = equipmentOutfits.get(id)?.variants[variant]
    if (!sprites) continue
    const key = `outfit:${variant}:${id}`
    if (!loading.has(key)) loadOutfit(id, look, sprites, key)
    const loaded = loading.get(key)
    if (loaded) return loaded
  }
}

export function heroVisualArt(look: HeroLook, pose: OutfitPose = 'front'): string {
  const outfit = heroOutfit(look)
  return outfit ? assetUrl(outfit.sprites[pose]) : heroArt(look.classId, look.presentation)
}
