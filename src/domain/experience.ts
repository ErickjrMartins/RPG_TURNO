import { balance } from '../content/balance'

const { xpPerLevel } = balance.experience.hero

export function levelFor(totalXp: number): number {
  return Math.floor(totalXp / xpPerLevel) + 1
}

export function xpAtLevel(level: number): number {
  return (level - 1) * xpPerLevel
}

export function experienceFor(totalXp: number) {
  const level = levelFor(totalXp)
  return { level, current: totalXp - xpAtLevel(level), required: xpPerLevel }
}
