import { balance } from '../content/balance'

const weights = balance.combatPower.legacyRelicaryWeights
type ScoredAttributes = Readonly<Record<keyof typeof weights, number>>

export function combatPowerFor({ hp, power, defense, precision, resistance }: ScoredAttributes): number {
  return hp * weights.hp + power * weights.power + defense * weights.defense
    + precision * weights.precision + resistance * weights.resistance
}
