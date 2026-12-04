import { balance } from '../content/balance'
import { percentagePowerAttributes, powerAttributeKeys, type PowerAttribute } from '../content/power-attributes'

export type PowerAttributes = Readonly<Partial<Record<PowerAttribute, number>>>
const percentageKeys = new Set<PowerAttribute>(percentagePowerAttributes)

export function powerFromAttributes(attributes: PowerAttributes): number {
  return powerAttributeKeys.reduce((total, key) =>
    total + (attributes[key] ?? 0) * (percentageKeys.has(key) ? 100 : 1) * balance.combatPower.weights[key], 0)
}
