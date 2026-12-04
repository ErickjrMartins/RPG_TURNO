import { balance, type BalanceConfig } from '../content/balance'
import { bundledBalance, legacyBalance } from '../content/balance/runtime'

const bundledThresholds = buildThresholds(bundledBalance.experience.hero)
const legacyThresholds = buildThresholds(legacyBalance.experience.hero)
const cachedCurves = new WeakMap<BalanceConfig['experience']['hero'], readonly number[]>([[bundledBalance.experience.hero, bundledThresholds]])
export const maxHeroLevel = bundledBalance.experience.hero.maxLevel

function buildThresholds({ baseXp, exponent, maxLevel, xpThresholds }: BalanceConfig['experience']['hero']): readonly number[] {
  if (xpThresholds) return xpThresholds
  const values = [0]
  for (let level = 1; level < maxLevel; level++) {
    values.push(values[level - 1]! + Math.floor(baseXp * level ** exponent))
  }
  return Object.freeze(values)
}

export function xpThresholds(): readonly number[] {
  const rule = balance.experience.hero
  const saved = cachedCurves.get(rule)
  if (saved) return saved
  const curve = buildThresholds(rule)
  cachedCurves.set(rule, curve)
  return curve
}

export function xpBasisForSave(): readonly number[] | undefined {
  const curve = xpThresholds()
  if (curve === legacyThresholds || (curve.length === legacyThresholds.length && curve.every((value, index) => value === legacyThresholds[index]))) return undefined
  return curve
}

export function xpAtLevel(level: number): number {
  const curve = xpThresholds()
  return curve[Math.min(curve.length, Math.max(1, level)) - 1]!
}

export function levelFor(totalXp: number): number {
  return levelInCurve(totalXp, xpThresholds())
}

function levelInCurve(totalXp: number, curve: readonly number[]): number {
  let low = 1
  let high = curve.length
  while (low < high) {
    const middle = Math.ceil((low + high) / 2)
    if (totalXp >= curve[middle - 1]!) low = middle
    else high = middle - 1
  }
  return low
}

export function validXpBasis(value: unknown): value is readonly number[] {
  return Array.isArray(value) && value.length === maxHeroLevel && value[0] === 0
    && value.every((entry, i) => Number.isSafeInteger(entry) && (i === 0 || entry > value[i - 1]))
}

export function rebaseXp(xp: number, basis: readonly number[] = legacyThresholds): number {
  const curve = xpThresholds()
  if (basis === curve || basis.every((value, index) => value === curve[index])) return xp
  const level = levelInCurve(xp, basis)
  const start = xpAtLevel(level)
  if (level === curve.length) return start
  const previous = basis[level - 1]!
  const range = xpAtLevel(level + 1) - start
  const offset = BigInt(xp - previous) * BigInt(range) / BigInt(basis[level]! - previous)
  return start + Number(offset)
}

export function experienceFor(totalXp: number) {
  const level = levelFor(totalXp)
  const atMax = level === maxHeroLevel
  const start = xpAtLevel(level)
  return { level, current: atMax ? 0 : totalXp - start, required: xpAtLevel(level + 1) - start, atMax }
}

export function gainExperience(totalXp: number, reward: number): number {
  return totalXp + Math.min(reward, Math.max(0, xpAtLevel(maxHeroLevel) - totalXp))
}

export function migrateLegacyXp(totalXp: number): number {
  const legacyStep = 100 // A versão 9 e anteriores gravavam níveis de 100 XP.
  const level = Math.floor(totalXp / legacyStep) + 1
  const start = xpAtLevel(level)
  const required = xpAtLevel(level + 1) - start
  const progress = BigInt(totalXp % legacyStep) * BigInt(required) / BigInt(legacyStep)
  return start + Number(progress)
}

export function enemyXpMultiplier(heroLevel: number, enemyLevel: number): number {
  const { zeroAt, penaltyPerLevel, bonusAfter, bonusPerLevel, maxBonus } = balance.experience.difference
  const difference = enemyLevel - heroLevel
  if (difference <= -zeroAt) return 0
  if (difference < 0) return Math.max(0, 1 + difference * penaltyPerLevel)
  return 1 + Math.min(maxBonus, Math.max(0, difference - bonusAfter) * bonusPerLevel)
}
