import { baseStock, type BaseStockId } from './base-materials'
import { advancedTiers, type TierMaterialId } from './equipment-tiers'

const tierMaterials = Object.fromEntries(advancedTiers.map((tier) => [
  tier.materialId, { name: `Resíduo · ${tier.name}`, icon: 'item-awakening.webp', category: 'Materiais' as const },
])) as Record<TierMaterialId, { name: string; icon: string; category: 'Materiais' }>

export type StockId = BaseStockId | TierMaterialId
export const stock: typeof baseStock & typeof tierMaterials = { ...baseStock, ...tierMaterials }
export const materialSpec = (id: StockId) => stock[id]!
