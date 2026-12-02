import { items } from './adventure'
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

interface RelicSpec {
  name: string
  icon: string
  slots: readonly GearSlot[]
  rarity: 'Comum' | 'Incomum' | 'Rara'
  bonus: Bonuses
  troop?: true
  affinity?: number
}

export const relics = {
  'dawn-brooch': { name: items['dawn-brooch'].name, icon: 'relic-dawn-brooch.webp', slots: ['rosary'], rarity: 'Comum', bonus: { power: 3, defense: 2 }, troop: true },
  'gate-insignia': { name: items['gate-insignia'].name, icon: 'relic-gate-insignia.webp', slots: ['talisman'], rarity: 'Incomum', bonus: { power: 5, defense: 3 }, troop: true },
  'veil-edge': { name: 'Lâmina do Limiar', icon: 'relic-veil-edge.webp', slots: ['weapon'], rarity: 'Comum', bonus: { power: 6, precision: 2 } },
  'ash-mantle': { name: 'Manto de Vigília', icon: 'relic-ash-mantle.webp', slots: ['mantle'], rarity: 'Incomum', bonus: { hp: 18, defense: 4 } },
  'ember-loop': { name: 'Elo da Brasa', icon: 'relic-ember-loop.webp', slots: ['ringLeft', 'ringRight'], rarity: 'Comum', bonus: { power: 3, precision: 1 }, troop: true },
  'hollow-loop': { name: 'Elo do Ocaso', icon: 'relic-hollow-loop.webp', slots: ['ringLeft', 'ringRight'], rarity: 'Incomum', bonus: { hp: 10, resistance: 5 } },
  'veil-rosary': { name: 'Rosário do Limiar', icon: 'relic-veil-rosary.webp', slots: ['rosary'], rarity: 'Rara', bonus: { defense: 5, resistance: 8 }, affinity: 3 },
  'abyss-heart': { name: 'Coração do Abismo', icon: 'relic-abyss-heart.webp', slots: ['talisman'], rarity: 'Rara', bonus: { hp: 14, power: 8 }, affinity: 4 },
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
