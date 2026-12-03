import { items } from './adventure'
import { classIds, type ClassId } from './classes'
import { balance } from './balance'
import { advancedTiers, equipmentTiers, tierExtraPieces, type TierExtraPart, type TierRelicId, type TierSetId } from './equipment-tiers'
import { equipmentRates, type EquipmentRate, type EquipmentRates, type Rarity, type RelicSetId } from './rarities'
import type { StockId } from './materials'

export { materialSpec, stock, type StockId } from './materials'

export const gearSlots = {
  weapon: 'Arma Maculada',
  mantle: 'Manto de Contenção',
  rosary: 'Rosário de Selamento',
  ringLeft: 'Anel de Vínculo I',
  ringRight: 'Anel de Vínculo II',
  talisman: 'Talismã de Domínio',
  gloves: 'Luvas de Enxerto',
  boots: 'Botas de Travessia',
} as const
export type GearSlot = keyof typeof gearSlots

export interface Bonuses {
  hp?: number
  power?: number
  defense?: number
  precision?: number
  resistance?: number
}

export const relicAttributes = ['hp', 'power', 'defense', 'precision', 'resistance'] as const
export type RelicAttribute = typeof relicAttributes[number]

export const equipmentRateNames = {
  criticalChance: 'Chance crítica', damageReduction: 'Redução de dano', speedBonus: 'Velocidade da formação',
} as const satisfies Record<keyof EquipmentRates, string>
export const equipmentRateKeys = equipmentRates
export type { EquipmentRates }

type SetId = RelicSetId | TierSetId
const originalSetNames = { alvor: 'Patrulha de Alvor', limiar: 'Selos do Limiar', vigilia: 'Vigília Profana', abismo: 'Ecos do Abismo' } as const satisfies Record<RelicSetId, string>
export const relicSets: Record<SetId, string> = {
  ...originalSetNames, ...Object.fromEntries(advancedTiers.map((tier) => [tier.setId, `Sigilos · ${tier.name}`])),
}
export const relicSetBonuses: Record<SetId, { rate: EquipmentRate; amount: number }> = {
  ...balance.equipment.setBonuses,
  ...Object.fromEntries(advancedTiers.map((tier) => [tier.setId, {
    rate: tier.specialization, amount: balance.equipment.attunementBonuses[tier.specialization],
  }])),
}
export const relicCategories = { weapon: 'Arma', armor: 'Armadura', accessory: 'Acessório' } as const

interface RelicSpec {
  name: string
  icon: string
  category: keyof typeof relicCategories
  slots: readonly GearSlot[]
  rarity: Rarity
  classes: readonly ClassId[]
  primary: Bonuses
  secondary: Bonuses
  special: Partial<EquipmentRates> & { affinity?: number }
  setId: SetId
  family?: number
  saleValue: number
  binding: 'free' | 'on-equip'
  troop?: true
}

export const recruitsRelics = {
  'dawn-brooch': {
    name: items['dawn-brooch'].name, icon: 'relic-dawn-brooch.webp', category: 'accessory', slots: ['rosary'], rarity: 'Comum',
    classes: classIds, primary: { power: 3 }, secondary: { defense: 2 }, special: {}, setId: 'alvor', saleValue: 8, binding: 'free', troop: true,
  },
  'gate-insignia': {
    name: items['gate-insignia'].name, icon: 'relic-gate-insignia.webp', category: 'accessory', slots: ['talisman'], rarity: 'Incomum',
    classes: classIds, primary: { power: 5 }, secondary: { defense: 3 }, special: {}, setId: 'alvor', saleValue: 12, binding: 'free', troop: true,
  },
  'veil-edge': {
    name: 'Lâmina do Limiar', icon: 'relic-veil-edge.webp', category: 'weapon', slots: ['weapon'], rarity: 'Comum',
    classes: classIds, primary: { power: 6 }, secondary: { precision: 2 }, special: { criticalChance: 0.012 }, setId: 'limiar', saleValue: 14, binding: 'free',
  },
  'ash-mantle': {
    name: 'Manto de Vigília', icon: 'relic-ash-mantle.webp', category: 'armor', slots: ['mantle'], rarity: 'Incomum',
    classes: classIds, primary: { hp: 18 }, secondary: { defense: 4 }, special: { damageReduction: 0.025 }, setId: 'vigilia', saleValue: 16, binding: 'free',
  },
  'ember-loop': {
    name: 'Elo da Brasa', icon: 'relic-ember-loop.webp', category: 'accessory', slots: ['ringLeft', 'ringRight'], rarity: 'Comum',
    classes: classIds, primary: { power: 3 }, secondary: { precision: 1 }, special: { speedBonus: 0.02 }, setId: 'vigilia', saleValue: 12, binding: 'free', troop: true,
  },
  'hollow-loop': {
    name: 'Elo do Ocaso', icon: 'relic-hollow-loop.webp', category: 'accessory', slots: ['ringLeft', 'ringRight'], rarity: 'Incomum',
    classes: classIds, primary: { hp: 10 }, secondary: { resistance: 5 }, special: { speedBonus: 0.025 }, setId: 'abismo', saleValue: 16, binding: 'free',
  },
  'veil-rosary': {
    name: 'Rosário do Limiar', icon: 'relic-veil-rosary.webp', category: 'accessory', slots: ['rosary'], rarity: 'Raro',
    classes: classIds, primary: { defense: 5 }, secondary: { resistance: 8 }, special: { affinity: 3, damageReduction: 0.018 }, setId: 'limiar', saleValue: 22, binding: 'on-equip',
  },
  'abyss-heart': {
    name: 'Coração do Abismo', icon: 'relic-abyss-heart.webp', category: 'accessory', slots: ['talisman'], rarity: 'Raro',
    classes: classIds, primary: { hp: 14, power: 8 }, secondary: {}, special: { affinity: 4, criticalChance: 0.015 }, setId: 'abismo', saleValue: 28, binding: 'on-equip',
  },
} as const satisfies Record<string, RelicSpec>

const extraModels = {
  gloves: { name: 'Luvas', icon: 'relic-gauntlet.webp', category: 'armor', slots: ['gloves'], primary: { precision: 2 }, secondary: { defense: 1 } },
  boots: { name: 'Botas', icon: 'relic-boots.webp', category: 'armor', slots: ['boots'], primary: { hp: 5 }, secondary: { resistance: 2 } },
  rosary: { name: 'Rosário', icon: 'relic-veil-rosary.webp', category: 'accessory', slots: ['rosary'], primary: { resistance: 4 }, secondary: { power: 2 } },
  ring: { name: 'Anel de Vigília', icon: 'relic-ember-loop.webp', category: 'accessory', slots: ['ringLeft', 'ringRight'], primary: { precision: 3 }, secondary: { power: 2 } },
  'ring-alt': { name: 'Anel da Penumbra', icon: 'relic-hollow-loop.webp', category: 'accessory', slots: ['ringLeft', 'ringRight'], primary: { hp: 7 }, secondary: { resistance: 2 } },
  talisman: { name: 'Talismã', icon: 'relic-abyss-heart.webp', category: 'accessory', slots: ['talisman'], primary: { power: 4 }, secondary: { defense: 2 } },
} as const satisfies Record<TierExtraPart, Pick<RelicSpec, 'name' | 'icon' | 'category' | 'slots' | 'primary' | 'secondary'>>

const tierRelics = Object.fromEntries(advancedTiers.flatMap((tier) => {
  const shared = { rarity: 'Comum', classes: classIds, family: tier.id, setId: tier.setId, binding: 'free' } as const
  const weapon: RelicSpec = {
    ...shared, name: `Lâmina · ${tier.name}`, category: 'weapon', icon: 'relic-veil-edge.webp', slots: ['weapon'],
    primary: { power: 8 }, secondary: { precision: 3 }, special: { criticalChance: 0.012 }, saleValue: Math.round(14 * tier.statBudget),
  }
  const armor: RelicSpec = {
    ...shared, name: `Manto · ${tier.name}`, category: 'armor', icon: 'relic-ash-mantle.webp', slots: ['mantle'],
    primary: { hp: 22 }, secondary: { defense: 5 }, special: { damageReduction: 0.025 }, saleValue: Math.round(16 * tier.statBudget),
  }
  return [[tier.weapon, weapon], [tier.armor, armor]] as const
})) as Record<TierRelicId, RelicSpec>

const extraRelics = Object.fromEntries(equipmentTiers.flatMap((tier) => tierExtraPieces(tier.id).map(({ id, part }) => {
  const model = extraModels[part]
  const item: RelicSpec = {
    ...model, name: `${model.name} · ${tier.name}`, rarity: 'Comum', classes: classIds, family: tier.id,
    setId: tier.id === 1 ? 'alvor' : tier.setId, binding: 'free', special: {}, saleValue: Math.round(9 * tier.statBudget),
  }
  return [id, item] as const
})))

export const relics: typeof recruitsRelics & typeof tierRelics = { ...recruitsRelics, ...tierRelics, ...extraRelics }
export type RelicId = keyof typeof relics
export const relicSpec = (id: RelicId): RelicSpec => relics[id]!

export const pins = {
  'pin-power': { power: 3 },
  'pin-life': { hp: 14 },
  'pin-guard': { defense: 3 },
  'pin-aim': { precision: 5 },
  'pin-resist': { resistance: 10 },
  'pin-oath': { power: 2 },
} as const satisfies Partial<Record<StockId, Bonuses>>
export type PinId = keyof typeof pins
export type GlyphId = 'glyph-pest' | 'glyph-void'
export type Lineage = 'pest' | 'void'
export const masteryPaths = { safe: 'Caminho Seguro', oath: 'Caminho da Jura' } as const
export type MasteryPath = keyof typeof masteryPaths
