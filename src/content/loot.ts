import type { BaseStockId } from './base-materials'
import type { StockId } from './materials'

export const lootCategories = {
  gold: 'Créditos', xp: 'Experiência', common: 'Materiais comuns', rare: 'Materiais raros',
  crafting: 'Materiais de fabricação', enhancement: 'Fortalecimento', fragment: 'Fragmentos de equipamentos',
  recipe: 'Receitas', equipment: 'Equipamentos completos', boss: 'Exclusivos de chefes', supplies: 'Provisões',
} as const

type MaterialCategory = Exclude<keyof typeof lootCategories, 'gold' | 'xp' | 'supplies' | 'equipment'>
const categories: Record<BaseStockId, MaterialCategory> = {
  ash: 'common', ichor: 'rare', graft: 'crafting', 'pin-power': 'enhancement', 'pin-life': 'enhancement',
  'pin-guard': 'enhancement', 'pin-aim': 'enhancement', 'pin-resist': 'enhancement', 'pin-oath': 'enhancement',
  'glyph-pest': 'rare', 'glyph-void': 'rare', 'core-pest': 'rare', 'core-void': 'rare', 'curse-core': 'crafting',
  awakening: 'crafting', marks: 'common', energy: 'common', 'profaned-thread': 'crafting',
  'refinement-stone': 'enhancement', 'relic-fragment': 'fragment', 'watch-blueprint': 'recipe',
  'abyssal-weapon-plan': 'recipe',
  'warden-trophy': 'boss', 'rift-trophy': 'boss', 'ice-trophy': 'boss',
}

export function lootCategory(id: StockId): MaterialCategory {
  if (id.startsWith('material-')) {
    if (id.endsWith('-boss-core')) return 'boss'
    if (id.endsWith('-stone')) return 'enhancement'
    if (id.endsWith('-monster-core')) return 'rare'
  }
  return categories[id as BaseStockId] ?? 'crafting'
}
