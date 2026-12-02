import { balance } from '../content/balance'

const { baseXp, exponent, maxLevel, xpThresholds } = balance.experience.hero
export const maxHeroLevel = maxLevel
const thresholds = xpThresholds ?? buildThresholds()

function buildThresholds(): number[] {
  const values = [0]
  for (let level = 1; level < maxLevel; level++) {
    values.push(values[level - 1]! + Math.floor(baseXp * level ** exponent))
  }
  return values
}

export function xpAtLevel(level: number): number {
  return thresholds[Math.min(maxLevel, Math.max(1, level)) - 1]!
}

export function levelFor(totalXp: number): number {
  let low = 1
  let high = maxLevel
  while (low < high) {
    const middle = Math.ceil((low + high) / 2)
    if (totalXp >= xpAtLevel(middle)) low = middle
    else high = middle - 1
  }
  return low
}

export function experienceFor(totalXp: number) {
  const level = levelFor(totalXp)
  const atMax = level === maxLevel
  const start = xpAtLevel(level)
  return { level, current: atMax ? 0 : totalXp - start, required: xpAtLevel(level + 1) - start, atMax }
}

export function gainExperience(totalXp: number, reward: number): number {
  return totalXp + Math.min(reward, Math.max(0, xpAtLevel(maxLevel) - totalXp))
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
