import { balance } from '../content/balance'
import { enemyXpMultiplier, experienceFor } from './experience'
import { encounterBoss, encounterScale, startingEnemies } from './enemy-scaling'
import type { Attempt, Profile } from './profile'

const rewards = balance.experience.rewards

export function victoryExperience(profile: Profile, attempt: Attempt): number {
  if (attempt.encounter === 'drill') return 0
  const { level, required } = experienceFor(profile.hero.xp)
  const enemyXp = (kind: keyof typeof rewards.enemyBase, enemyLevel: number) => Math.floor(rewards.enemyBase[kind]
    * (1 + (enemyLevel - 1) * rewards.enemyGrowthPerLevel) * enemyXpMultiplier(level, enemyLevel))

  const scale = encounterScale(attempt)
  const firstWaveXp = startingEnemies(scale).reduce((total, enemy) => total + enemyXp(enemy.category, enemy.level), 0)
  if (attempt.encounter === 'ruins') return rewards.mainQuest.ruins + firstWaveXp
  if (attempt.encounter === 'gate') return rewards.mainQuest.gate + rewards.campaign.gate + firstWaveXp

  const id = attempt.encounter
  const boss = encounterBoss(scale)!
  const bossLevel = boss.level
  const kills = firstWaveXp + enemyXp(boss.category, bossLevel)
  const dungeon = Math.floor(rewards.dungeons[id] * enemyXpMultiplier(level, bossLevel))
  const first = !profile.campaign.zones[id]?.clears
  const firstClearXp = first ? rewards.sideQuestFirstClear + (id === 'observatory' ? rewards.campaign.observatory : 0) : 0
  const extraChallenge = attempt.challenge ? Math.floor((kills + dungeon) * rewards.challengeBonus) : 0
  const earned = kills + dungeon + extraChallenge
  const challengeFloor = attempt.challenge && id === rewards.scalingChallenge.zone && level === bossLevel
    ? Math.floor(required * rewards.scalingChallenge.xpFraction) : 0
  return Math.max(earned, challengeFloor) + firstClearXp
}
