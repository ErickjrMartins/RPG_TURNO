import { baseStock, type BaseStockId } from './base-materials'
import { balance, type BalanceConfig } from './balance'
import { bundledBalance } from './balance/runtime'
import { advancedTiers, equipmentTiers, type TierMaterialId } from './equipment-tiers'
import { dungeonRoutes, type DungeonMaterialId } from './dungeons'
import { familyMaterialId, materialFamilies, materialFamilyIds, type FamilyMaterialId, type MaterialFamily } from './material-families'
import { rarities, rarityRank, type Rarity } from './rarities'

const tierMaterials = Object.fromEntries(advancedTiers.map((tier) => [
  tier.materialId, { name: `Resíduo · ${tier.name}`, icon: 'item-awakening.webp', category: 'Materiais' as const },
])) as Record<TierMaterialId, { name: string; icon: string; category: 'Materiais' }>
const dungeonStock = Object.fromEntries(dungeonRoutes.map(({ materialId, material }) => [
  materialId, { name: material, icon: 'item-graft.webp', category: 'Materiais' as const },
])) as Record<DungeonMaterialId, { name: string; icon: string; category: 'Materiais' }>

export interface FamilyMaterial {
  id: FamilyMaterialId
  family: MaterialFamily
  tier: number
  name: string
  icon: string
  category: 'Materiais'
  rarity: Rarity
  price: number
}

function buildCatalog(config: BalanceConfig['materials']) {
  const tiers = equipmentTiers.map((tier) => materialFamilyIds.map((family): FamilyMaterial => {
    const spec = materialFamilies[family]
    const rule = config.families[family]
    const rarity = Math.min(rarities.length - 1, rarityRank(rule.rarity) + Math.floor((tier.id - 1) / config.tiersPerRarity))
    const familyName = `${spec.name} · ${tier.name}`
    return {
      id: familyMaterialId(tier.id, family), family, tier: tier.id,
      name: family === 'ore' ? config.oreNames[tier.id - 1] ?? familyName : familyName,
      icon: spec.icon, category: 'Materiais', rarity: rarities[rarity]!,
      price: rule.price + (tier.id - 1) * config.salePerTier,
    }
  }))
  return { tiers, byId: Object.fromEntries(tiers.flat().map((material) => [material.id, material])) as Record<FamilyMaterialId, FamilyMaterial> }
}

const bundledCatalog = buildCatalog(bundledBalance.materials)
const catalogs = new WeakMap([[bundledBalance.materials, bundledCatalog]])

function catalog() {
  const config = balance.materials
  const cached = catalogs.get(config)
  if (cached) return cached
  const current = buildCatalog(config)
  catalogs.set(config, current)
  return current
}

export const materialsOfTier = (tier: number): readonly FamilyMaterial[] => catalog().tiers[tier - 1] ?? []

export function familyMaterial(id: unknown): FamilyMaterial | undefined {
  return typeof id === 'string' && Object.hasOwn(bundledCatalog.byId, id) ? catalog().byId[id as FamilyMaterialId] : undefined
}

export type StockId = BaseStockId | TierMaterialId | FamilyMaterialId | DungeonMaterialId
const familyStock: Readonly<Record<FamilyMaterialId, Pick<FamilyMaterial, 'name' | 'icon' | 'category'>>> = bundledCatalog.byId
export const stock: typeof baseStock & typeof tierMaterials & typeof familyStock & typeof dungeonStock = { ...baseStock, ...tierMaterials, ...familyStock, ...dungeonStock }
export const materialSpec = (id: StockId) => familyMaterial(id) ?? stock[id]!
