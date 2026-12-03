import { equipmentRates } from './rarities'

export const equipmentSets = {
  rupture: { name: 'Ruptura Rubra', style: 'Ofensivo' },
  sentinel: { name: 'Vigília de Ferro', style: 'Defensivo' },
  hunter: { name: 'Olho do Predador', style: 'Crítico' },
  ritual: { name: 'Círculo Profano', style: 'Mágico' },
  ward: { name: 'Pacto da Guarda', style: 'Suporte' },
  tempo: { name: 'Passo do Véu', style: 'Velocidade' },
  twilight: { name: 'Limiar Duplo', style: 'Híbrido' },
} as const

export type EquipmentSetId = keyof typeof equipmentSets
export const equipmentSetIds = Object.keys(equipmentSets) as EquipmentSetId[]
export const equipmentSetStats = ['hp', 'power', 'defense', 'precision', 'resistance', ...equipmentRates] as const
export const equipmentSetEffectLimits = {
  paidDamage: 0.2, executeDamage: 0.2, openingShield: 0.2, criticalGuard: 0.2,
  criticalDamage: 0.2, criticalEnergy: 10, debuffRounds: 1, oathDamage: 0.2,
  supportPower: 0.25, allyHeal: 0.08, openingEnergy: 20, roundEnergy: 8, basicDamage: 0.2,
} as const

export type SetEffectId = keyof typeof equipmentSetEffectLimits
export type SetCombatEffects = Partial<Record<SetEffectId, number>>
export const setThresholds = [2, 4, 6, 8] as const

export function isEquipmentSet(value: unknown): value is EquipmentSetId {
  return typeof value === 'string' && Object.hasOwn(equipmentSets, value)
}
