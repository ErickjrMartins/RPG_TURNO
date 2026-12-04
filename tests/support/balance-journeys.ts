import type { EncounterId } from '../../src/content/adventure'
import { balance } from '../../src/content/balance'
import { classIds, type ClassId } from '../../src/content/classes'
import { dungeonDifficulties, type DungeonDifficulty } from '../../src/content/dungeon-modes'
import { dungeonModeKey, dungeonRoute } from '../../src/content/dungeons'
import { equipmentTiers } from '../../src/content/equipment-tiers'
import { rarityRank } from '../../src/content/rarities'
import { relicSpec } from '../../src/content/relics'
import { advanceBattle, areaTargets, availableTargets, playerAction, skillBlocked, startBattle } from '../../src/domain/battle'
import { goldLimit } from '../../src/domain/city'
import { combatPowerFor } from '../../src/domain/combat-power'
import { commissionOffers, fulfillCommission } from '../../src/domain/commissions'
import { craftRelic, craftingDetails } from '../../src/domain/crafting'
import { creditQuote } from '../../src/domain/economy'
import { equipmentBlock, rarityFor } from '../../src/domain/equipment-scaling'
import { claimLogin } from '../../src/domain/events'
import { levelFor } from '../../src/domain/experience'
import { saleDetails, sellRelic } from '../../src/domain/merchant'
import { battleCreditTerms, equip, heroGearWearer, hire, newProfile, settleAttempt, startAttempt, type Profile } from '../../src/domain/profile'
import { dismantleRelic, equipped, quickEquipSlot, type Relic } from '../../src/domain/relicary'
import { strengtheningDetails, strengthenRelic } from '../../src/domain/strengthening'
import { randomStream, rootSeed } from './balance-random'

const days = 28
const anchor = Date.UTC(2026, 11, 7, 12)
const dailySpan = 86_400_000
const tiersDescending = [...equipmentTiers].reverse()

export const schedules = [
  { name: 'Casual', minutes: 35, week: [0, 2, 5], maxMode: 1, maxUpgrade: 2, secondsPerRound: 28 },
  { name: 'Intermediário', minutes: 70, week: [0, 1, 2, 4, 5], maxMode: 2, maxUpgrade: 5, secondsPerRound: 20 },
  { name: 'Dedicado', minutes: 130, week: [0, 1, 2, 3, 4, 5, 6], maxMode: 3, maxUpgrade: 8, secondsPerRound: 14 },
] as const
type Schedule = typeof schedules[number]
type Stage = { encounter: EncounterId; tier?: number; difficulty?: DungeonDifficulty }

function battleFor(profile: Profile, stage: Stage, seed: number, now: number) {
  const fighting = startAttempt(profile, stage.encounter, seed, stage)
  let battle = startBattle(fighting)
  for (let turn = 0; turn < 40 && battle.phase === 'player'; turn++) {
    const hero = battle.units.find(({ id }) => id === 'hero')!
    const picks = battle.skills.filter((skill) => !skillBlocked(battle, skill)).flatMap((skill) => availableTargets(battle, skill).map((target) => {
      const damage = battle.sealed ? 0 : areaTargets(battle, skill, target).reduce((score, unit) => score + (unit.team === 'enemies'
        ? Math.min(unit.hp, Math.max(0, (skill.damage ?? 0) * hero.power - unit.defense * balance.combat.damage.defenseFactor)) : 0), 0)
      const urgent = target.id === 'hero' && hero.hp < hero.maxHp * 0.4 ? (skill.heal ?? 0) * 2 : 0
      return { skill: skill.id, target: target.id, score: skill.abyss && (battle.sealed || battle.dungeonPulseRound) ? 10_000 : damage + urgent }
    })).sort((a, b) => b.score - a.score)
    const pick = picks[0]!
    battle = playerAction(battle, pick.skill, pick.target).state
    while (battle.phase === 'resolution') battle = advanceBattle(battle).state
  }
  const { round, corrosion, reinforced, units } = battle
  const won = battle.phase === 'victory'
  return { won, stalled: battle.phase === 'player', rounds: round,
    profile: settleAttempt(fighting, fighting.pending!, won ? 'victory' : 'defeat', now, { rounds: round, corrosion, reinforced,
      fallen: units.filter(({ team, hp }) => team === 'allies' && hp === 0).length }) }
}

function chooseStage(profile: Profile, schedule: Schedule, losses: ReadonlyMap<string, number>): Stage {
  if (!profile.completed.includes('ruins')) return { encounter: 'ruins' }
  if (!profile.completed.includes('gate')) return { encounter: 'gate' }
  const heroLevel = levelFor(profile.hero.xp)
  for (const tier of tiersDescending) {
    if (tier.minLevel > heroLevel) continue
    const route = dungeonRoute(tier.id)
    if (!route) continue
    const eligible = dungeonDifficulties.slice(0, schedule.maxMode + 1).filter((_, index) => index === 0
      || !!profile.campaign.dungeons?.[dungeonModeKey(tier.id, dungeonDifficulties[index - 1]!)]?.clears)
    const difficulty = eligible.reverse().find((mode) => (losses.get(dungeonModeKey(tier.id, mode)) ?? 0) < 2)
    if (difficulty) return { encounter: route.zone, tier: tier.id, difficulty }
  }
  return { encounter: 'watch' }
}

function improveLoadout(profile: Profile, candidates: readonly Relic[]) {
  let score = combatPowerFor(profile)
  for (const item of candidates) {
    if (equipmentBlock(item, heroGearWearer(profile.hero))) continue
    if (profile.relicary.relics.indexOf(item) >= profile.relicary.capacity && !equipped(profile.relicary, item.key)) continue
    const slot = quickEquipSlot(profile.relicary, item)
    const compared = equip(profile, item.key, slot)
    const power = combatPowerFor(compared)
    if (power > score) {
      profile = compared
      score = power
    }
  }
  return profile
}

function manageGear(profile: Profile, stage: Stage) {
  if (!stage.tier || !stage.difficulty) return profile
  const weapon = profile.relicary.relics.find(({ key }) => key === profile.relicary.slots.weapon)
  const equippedTier = weapon ? relicSpec(weapon.id).family ?? 1 : 0
  const wanted = stage.tier === 1 ? 'veil-edge' : equipmentTiers[stage.tier - 1]!.weapon
  if (equippedTier < stage.tier && craftingDetails(profile, wanted).restrictions.length === 0) {
    const updated = craftRelic(profile, wanted)
    return improveLoadout(updated, updated.relicary.relics.slice(-1))
  }
  const offer = commissionOffers(profile, stage.tier, stage.difficulty).find(({ id }) => id === wanted)
  if (offer && !offer.restriction && (!weapon || rarityRank(rarityFor(weapon)) < rarityRank(offer.rarity) || equippedTier < stage.tier)) {
    const updated = fulfillCommission(profile, stage.tier, stage.difficulty, wanted)
    return improveLoadout(updated, updated.relicary.relics.slice(-1))
  }
  return profile
}

function expeditionJourney(schedule: Schedule, classId: ClassId, seed: number) {
  const rng = randomStream(seed)
  const losses = new Map<string, number>()
  const metrics = { classId, routine: schedule.name, level: 1, tier: 1, gold: 0, power: 0, wins: 0, defeats: 0, stalled: 0,
    minutes: 0, income: 0, dailyLoss: 0, capacityLoss: 0, spent: 0, cappedDays: 0, fights: 0, firstUpgrade: undefined as number | undefined,
    initialGear: undefined as number | undefined, rare: undefined as number | undefined, epic: undefined as number | undefined,
    legendary: undefined as number | undefined, tier2: undefined as number | undefined, tier3: undefined as number | undefined,
    tier10Day: undefined as number | undefined }
  let profile = newProfile('Amostra', classId, 'feminine')
  for (let day = 0; day < days; day++) {
    if (!schedule.week.some((dayOfWeek) => dayOfWeek === day % 7)) continue
    const now = anchor + day * dailySpan
    const beforeSession = metrics.minutes
    if (profile.completed.includes('ruins')) {
      const daily = claimLogin(profile, now)
      metrics.income += daily.gold - profile.gold
      profile = daily
    }
    let spentUpgrade = false
    while (metrics.minutes - beforeSession < schedule.minutes) {
      const stage = chooseStage(profile, schedule, losses)
      if (stage.encounter === 'gate' && profile.recruits.length === 0) {
        const before = profile.gold
        profile = hire(hire(profile, 'sentry'), 'bowman')
        metrics.spent += before - profile.gold
      }
      const owned = new Set(profile.relicary.relics.map(({ key }) => key))
      const fight = battleFor(profile, stage, rng(), now)
      metrics.fights++
      metrics.minutes += (45 + schedule.secondsPerRound * fight.rounds) / 60
      if (!fight.won) {
        profile = fight.profile
        metrics.defeats++
        metrics.stalled += Number(fight.stalled)
        if (stage.tier && stage.difficulty) {
          const key = dungeonModeKey(stage.tier, stage.difficulty)
          losses.set(key, (losses.get(key) ?? 0) + 1)
        }
        continue
      }
      metrics.wins++
      const credited = fight.profile.gold - profile.gold
      metrics.income += credited
      const { nominal, budget } = battleCreditTerms(profile, stage)
      const quote = creditQuote(profile, nominal, now, budget)
      if (credited !== quote.credited) throw new Error('A previsão de Créditos divergiu da vitória.')
      metrics.dailyLoss += quote.dailyLoss
      metrics.capacityLoss += quote.capacityLoss
      profile = improveLoadout(fight.profile, fight.profile.relicary.relics.filter(({ key }) => !owned.has(key)))
      const beforePreparation = profile.gold
      profile = manageGear(profile, stage)
      const targetKey = profile.relicary.slots.weapon ?? profile.relicary.slots.rosary
      const target = profile.relicary.relics.find(({ key }) => key === targetKey)
      if (target && !spentUpgrade && target.refine < schedule.maxUpgrade && !strengtheningDetails(profile, target)?.restriction) {
        const upgrade = strengthenRelic(profile, target.key, () => rng() / 0x100000000)
        profile = upgrade.profile
        spentUpgrade = true
        metrics.minutes += 0.75
        if (upgrade.success) metrics.firstUpgrade ??= Math.round(metrics.minutes)
      }
      metrics.spent += beforePreparation - profile.gold
      if (profile.relicary.slots.weapon) metrics.initialGear ??= Math.round(metrics.minutes)
      for (const item of profile.relicary.relics.filter(({ key }) => !owned.has(key))) {
        const tier = relicSpec(item.id).family ?? 1
        if (tier < 2 || tier > 4) continue
        const rank = rarityRank(rarityFor(item))
        if (rank >= rarityRank('Raro')) metrics.rare ??= Math.round(metrics.minutes)
        if (rank >= rarityRank('Épico')) metrics.epic ??= Math.round(metrics.minutes)
        if (rank >= rarityRank('Lendário')) metrics.legendary ??= Math.round(metrics.minutes)
      }
      const level = levelFor(profile.hero.xp)
      if (level >= 10) metrics.tier2 ??= Math.round(metrics.minutes)
      if (level >= 20) metrics.tier3 ??= Math.round(metrics.minutes)
      if (level >= equipmentTiers.at(-1)!.minLevel) metrics.tier10Day ??= day + 1
      // Escoa somente duplicatas acima de uma reserva de espaço para o próximo saque.
      while (profile.relicary.relics.length >= profile.relicary.capacity - 4) {
        const excess = profile.relicary.relics.find((item) => !equipped(profile.relicary, item.key)
          && !item.locked && profile.relicary.relics.some((other) => other.key !== item.key && other.id === item.id && rarityRank(rarityFor(other)) >= rarityRank(rarityFor(item))))
        if (!excess) break
        const sale = saleDetails(profile, excess, now)
        if (sale.restriction) {
          profile = { ...profile, relicary: dismantleRelic(profile.relicary, excess.key) }
        } else {
          profile = sellRelic(profile, excess.key, sale.price, now)
          metrics.income += sale.price
        }
      }
    }
    metrics.cappedDays += Number(profile.gold >= goldLimit(profile.city))
  }
  metrics.level = levelFor(profile.hero.xp)
  metrics.tier = tiersDescending.find(({ minLevel }) => minLevel <= metrics.level)!.id
  metrics.gold = profile.gold
  metrics.power = combatPowerFor(profile)
  if (metrics.gold !== metrics.income - metrics.spent) throw new Error('Balanço de Créditos inconsistente.')
  return metrics
}

export function simulateJourneys(repeats = 6) {
  return schedules.flatMap((schedule) => classIds.flatMap((classId) => Array.from({ length: repeats }, (_, index) =>
    expeditionJourney(schedule, classId, rootSeed ^ Math.imul(index + 1, 0xc987)))))
}
