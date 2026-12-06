import { balance } from '../content/balance'
import { lobbyBoss, lobbyNestBoss, type LobbyBossId } from '../game/lobby-boss'
import { enemyXpMultiplier, gainExperience, levelFor } from '../domain/experience'
import { appendLoot, rollStock, stockAwards, stockFromAwards, type LootAward } from '../domain/loot'
import type { Profile } from '../domain/profile'
import { addStock } from '../domain/relicary'

export interface CoopReward {
  run: string
  mission: LobbyBossId
  difficulty: 'normal' | 'hard'
  earnedAt: number
}

export function grantCoopReward(profile: Profile, reward: CoopReward, now: number, seed: number) {
  const nest = reward.mission === 'nest'
  const hard = reward.difficulty === 'hard'
  const source = `coop:${reward.mission}:${reward.difficulty}`
  const encounter = nest ? 'nest' : 'gate'
  const name = nest ? lobbyNestBoss.name : lobbyBoss.name
  const enemyLevel = (nest ? 5 : 2) + Number(hard)
  const heroLevel = levelFor(profile.hero.xp)
  const { enemyBase, enemyGrowthPerLevel } = balance.experience.rewards
  const nominal = Math.floor(enemyBase[nest ? 'specialBoss' : 'boss'] * (1 + (enemyLevel - 1) * enemyGrowthPerLevel)
    * enemyXpMultiplier(heroLevel, enemyLevel))
  const xp = gainExperience(profile.hero.xp, nominal)
  const stock = nest ? balance.loot.zones.nest.materials : balance.loot.fixed.gate
  const materials = [
    ...stockAwards({ ash: stock.ash, ichor: stock.ichor }, source),
    ...rollStock([
      { id: source, label: name, level: enemyLevel, rows: nest ? balance.loot.tables.dungeons.nest : balance.loot.tables.events.expedition },
      { id: `${source}:boss`, label: name, level: enemyLevel, rows: balance.loot.tables.bosses[encounter] },
    ], seed, 1, heroLevel),
  ]
  const earned = xp - profile.hero.xp
  const awards: LootAward[] = earned ? [{ kind: 'xp', amount: earned, source }, ...materials] : materials
  return {
    xp: earned, awards,
    profile: appendLoot({ ...profile, hero: { ...profile.hero, xp }, relicary: addStock(profile.relicary, stockFromAwards(materials)) },
      { id: `coop-${reward.run}`, at: now, awards, protected: false, context: { seed, heroLevel } }),
  }
}
