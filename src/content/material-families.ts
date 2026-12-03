export const materialFamilies = {
  ore: { label: 'Minérios', name: 'Minério', icon: 'material-ore.webp' },
  leather: { label: 'Couros', name: 'Couro', icon: 'material-leather.webp' },
  fabric: { label: 'Tecidos', name: 'Tecido', icon: 'material-fabric.webp' },
  essence: { label: 'Essências mágicas', name: 'Essência Mágica', icon: 'material-essence.webp' },
  crystal: { label: 'Cristais', name: 'Cristal', icon: 'material-crystal.webp' },
  soul: { label: 'Fragmentos de almas', name: 'Fragmento de Alma', icon: 'material-soul.webp' },
  'monster-core': { label: 'Núcleos de monstros', name: 'Núcleo de Monstro', icon: 'material-monster-core.webp' },
  'boss-core': { label: 'Núcleos de chefes', name: 'Núcleo de Chefe', icon: 'material-boss-core.webp' },
  catalyst: { label: 'Catalisadores', name: 'Catalisador', icon: 'material-catalyst.webp' },
  stone: { label: 'Pedras de aprimoramento', name: 'Pedra de Aprimoramento', icon: 'material-stone.webp' },
  ascension: { label: 'Materiais de ascensão', name: 'Matéria de Ascensão', icon: 'material-ascension.webp' },
} as const

export type MaterialFamily = keyof typeof materialFamilies
export type FamilyMaterialId = `material-${number}-${MaterialFamily}`
export const materialFamilyIds = Object.keys(materialFamilies) as MaterialFamily[]
export const materialRegions = ['fields', 'marsh', 'ridge'] as const
export const materialSources = ['region', 'elite', 'boss', 'challenge'] as const

export function familyMaterialId(tier: number, family: MaterialFamily): FamilyMaterialId {
  return `material-${tier}-${family}`
}
