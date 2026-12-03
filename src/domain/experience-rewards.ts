import { balance } from '../content/balance'
import { bosses } from '../content/bosses'
import { zone } from '../content/campaign'
import type { Attributes } from '../content/classes'
import { equipmentTier } from '../content/equipment-tiers'
import { enemyXpMultiplier, experienceFor } from './experience'
import type { Attempt, Profile } from './profile'

const rewards = balance.experience.rewards

export function challengeLevelBonus(attempt: Pick<Attempt, "challenge" | "encounter" | "tier">, heroLevel: number): number {
  if (!attempt.challenge || attempt.encounter !== rewards.scalingChallenge.zone) return 0
  const tier = attempt.tier === undefined ? undefined : equipmentTier(attempt.tier)
  const scaledLevel = tier ? Math.max(tier.minLevel, Math.min(heroLevel, tier.maxLevel)) : heroLevel
  return Math.max(0, scaledLevel - bosses[attempt.encounter].level)
}

export function scaleChallengeEnemy(stats: Attributes, levelBonus: number): Attributes {
  const growth = rewards.scalingChallenge.statsPerLevel
  return {
    hp: stats.hp + growth.hp * levelBonus,
    power: stats.power + growth.power * levelBonus,
    defense: stats.defense + growth.defense * levelBonus,
    speed: stats.speed,
  }
}

export function victoryExperience(profile: Profile, attempt: Attempt): number {
  if (attempt.encounter === 'drill') return 0
  const { level, required } = experienceFor(profile.hero.xp)
  const enemyXp = (kind: keyof typeof rewards.enemyBase, enemyLevel: number) => Math.floor(rewards.enemyBase[kind]
    * (1 + (enemyLevel - 1) * rewards.enemyGrowthPerLevel) * enemyXpMultiplier(level, enemyLevel))

  if (attempt.encounter === 'ruins') return rewards.mainQuest.ruins + 2 * enemyXp('common', rewards.stationLevel)
  if (attempt.encounter === 'gate') return rewards.mainQuest.gate + rewards.campaign.gate + enemyXp('boss', bosses.gate.level)

  const id = attempt.encounter
  const bossLevel = bosses[id].level + challengeLevelBonus(attempt, level)
  const commonLevel = Math.max(1, bossLevel - rewards.commonLevelsBelowBoss)
  const kills = (zone(id).focus - 1) * enemyXp('common', commonLevel) + enemyXp('elite', bossLevel) + enemyXp('boss', bossLevel)
  const dungeon = Math.floor(rewards.dungeons[id] * enemyXpMultiplier(level, bossLevel))
  const first = !profile.campaign.zones[id]?.clears
  const firstClearXp = first ? rewards.sideQuestFirstClear + (id === 'observatory' ? rewards.campaign.observatory : 0) : 0
  const extraChallenge = attempt.challenge ? Math.floor((kills + dungeon) * rewards.challengeBonus) : 0
  const earned = kills + dungeon + extraChallenge
  const challengeFloor = attempt.challenge && id === rewards.scalingChallenge.zone && level === bossLevel
    ? Math.floor(required * rewards.scalingChallenge.xpFraction) : 0
  return Math.max(earned, challengeFloor) + firstClearXp
}
