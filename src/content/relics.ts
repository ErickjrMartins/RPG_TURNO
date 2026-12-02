import { items } from './adventure'
import { classIds, type ClassId } from './classes'
import type { StockId } from './materials'

export { stock, type StockId } from './materials'

export const gearSlots = {
  weapon: 'Arma Maculada',
  mantle: 'Manto de Contenção',
  rosary: 'Rosário de Selamento',
  ringLeft: 'Anel de Vínculo I',
  ringRight: 'Anel de Vínculo II',
  talisman: 'Talismã de Domínio',
} as const
export type GearSlot = keyof typeof gearSlots

export interface Bonuses {
  hp?: number
  power?: number
  defense?: number
  precision?: number
  resistance?: number
}

export interface EquipmentRates {
  criticalChance: number
  damageReduction: number
  speedBonus: number
}

export const equipmentRateNames = {
  criticalChance: 'Chance crítica', damageReduction: 'Redução de dano', speedBonus: 'Velocidade da formação',
} as const satisfies Record<keyof EquipmentRates, string>
export const equipmentRateKeys = Object.keys(equipmentRateNames) as (keyof EquipmentRates)[]

export const relicSets = { alvor: 'Patrulha de Alvor', limiar: 'Selos do Limiar', vigilia: 'Vigília Profana', abismo: 'Ecos do Abismo' } as const
export const relicCategories = { weapon: 'Arma', armor: 'Armadura', accessory: 'Acessório' } as const

interface RelicSpec {
  name: string
  icon: string
  category: keyof typeof relicCategories
  slots: readonly GearSlot[]
  rarity: 'Comum' | 'Incomum' | 'Rara'
  classes: readonly ClassId[]
  primary: Bonuses
  secondary: Bonuses
  special: Partial<EquipmentRates> & { affinity?: number }
  setId: keyof typeof relicSets
  saleValue: number
  binding: 'free' | 'on-equip'
  troop?: true
}

export const relics = {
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
    name: 'Rosário do Limiar', icon: 'relic-veil-rosary.webp', category: 'accessory', slots: ['rosary'], rarity: 'Rara',
    classes: classIds, primary: { defense: 5 }, secondary: { resistance: 8 }, special: { affinity: 3, damageReduction: 0.018 }, setId: 'limiar', saleValue: 22, binding: 'on-equip',
  },
  'abyss-heart': {
    name: 'Coração do Abismo', icon: 'relic-abyss-heart.webp', category: 'accessory', slots: ['talisman'], rarity: 'Rara',
    classes: classIds, primary: { hp: 14, power: 8 }, secondary: {}, special: { affinity: 4, criticalChance: 0.015 }, setId: 'abismo', saleValue: 28, binding: 'on-equip',
  },
} as const satisfies Record<string, RelicSpec>

export type RelicId = keyof typeof relics
export const relicSpec = (id: RelicId): RelicSpec => relics[id]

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
