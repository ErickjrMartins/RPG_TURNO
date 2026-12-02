import { balance } from '../content/balance'
import { equipmentRateKeys, type EquipmentRates } from '../content/relics'

const weights = balance.combatPower.legacyRelicaryWeights
type ScoredAttributes = Readonly<Record<keyof typeof weights, number> & Partial<EquipmentRates>>

export function combatPowerFor(attributes: ScoredAttributes): number {
  const { hp, power, defense, precision, resistance } = attributes
  const ratePower = equipmentRateKeys.reduce((total, key) => total + (attributes[key] ?? 0) * balance.equipment.percentScaling[key].powerWeight, 0)
  return hp * weights.hp + power * weights.power + defense * weights.defense + precision * weights.precision + resistance * weights.resistance
    + Math.round(ratePower)
}
