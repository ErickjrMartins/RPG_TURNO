import { balance } from '../content/balance'
import { bosses } from '../content/bosses'
import { challengeBonus, coreExchange, dailyEnergy, sweepCost, zones, type ZoneId } from '../content/campaign'
import { equipmentTier, tierChallengeZone } from '../content/equipment-tiers'
import { isRarity, rarities, rarityRank, type Rarity } from '../content/rarities'
import { recruitsRelics, relicSpec, type RelicId, type StockId } from '../content/relics'
import type { Attempt, Profile } from './profile'
import { addRelic, addStock, isRelicId, isStock } from './relicary'
import { levelFor } from './experience'

interface RecordOfZone { clears: number; stars: number }
export interface Spoil {
  seat: number
  rewards: Partial<Record<StockId, number>>
  relic: RelicId | null
  rarity?: Rarity
}

export interface Campaign {
  zones: Partial<Record<ZoneId, RecordOfZone>>
  chargeDay: string
  usedEnergy: number
  last: { attempt: number; zone: ZoneId; stars: number; first: boolean; spoils: Spoil[] } | null
}

export interface BattleScore {
  rounds: number
  fallen: number
  corrosion: number
}

export function newCampaign(): Campaign {
  return { zones: {}, chargeDay: '', usedEnergy: 0, last: null }
}

export function isZone(value: unknown): value is ZoneId { return typeof value === 'string' && Object.hasOwn(zones, value) }

export function isDay(value: unknown): value is string {
  return typeof value === 'string' && /^(\d{4}-\d{2}-\d{2}|)$/.test(value)
}

function record(value: unknown): value is Record<string, unknown> { return !!value && typeof value === 'object' && !Array.isArray(value) }
function count(value: unknown, max = Number.MAX_SAFE_INTEGER): value is number {
  return typeof value === 'number' && Number.isSafeInteger(value) && value >= 0 && value <= max
}

export function isCampaign(value: unknown): value is Campaign {
  if (!record(value) || !record(value.zones) || !isDay(value.chargeDay) || !count(value.usedEnergy, dailyEnergy)) return false
  const valid = Object.entries(value.zones).every(([id, zone]) => isZone(id) && record(zone) && count(zone.clears) && count(zone.stars, 3))
  if (!valid || value.last === null) return valid
  const last = value.last
  return record(last) && count(last.attempt) && isZone(last.zone) && count(last.stars, 3) && typeof last.first === 'boolean'
    && Array.isArray(last.spoils) && last.spoils.length >= 1 && last.spoils.length <= 4
    && last.spoils.every((loot) => record(loot) && count(loot.seat, 4) && record(loot.rewards)
      && Object.entries(loot.rewards).every(([id, amount]) => isStock(id) && count(amount))
      && (loot.relic === null || isRelicId(loot.relic))
      && (loot.rarity === undefined || (isRelicId(loot.relic) && isRarity(loot.rarity)
        && rarityRank(loot.rarity) >= rarityRank(relicSpec(loot.relic).rarity))))
}

export function localDay(now: number): string {
  const date = new Date(now)
  const two = (value: number) => String(value).padStart(2, '0')
  return `${date.getFullYear()}-${two(date.getMonth() + 1)}-${two(date.getDate())}`
}

export function energyLeft(campaign: Campaign, now: number): number {
  return dailyEnergy - (localDay(now) <= campaign.chargeDay ? campaign.usedEnergy : 0)
}

export function zoneUnlocked(profile: Profile, zone: ZoneId): boolean {
  const prerequisite = zones[zone].prerequisite
  return prerequisite === 'gate' ? profile.completed.includes('gate') : !!profile.campaign.zones[prerequisite as ZoneId]?.clears
}

export function tierChallengeBlock(profile: Profile, id: number): string | undefined {
  const tier = equipmentTier(id)
  if (!tier || id === 1) return 'Tier de desafio indisponível.'
  if (!zoneUnlocked(profile, tierChallengeZone)) return `Desbloqueie ${zones[tierChallengeZone].name}.`
  if (levelFor(profile.hero.xp) < tier.minLevel) return `Requer nível ${tier.minLevel}.`
  return undefined
}

function lootRoll(seed: number, seat: number): number {
  return ((Math.imul(seed ^ Math.imul(seat, 2630859367), 1664525) + 1013904223) >>> 0) / 0x100000000
}

const rarityDrops = balance.loot.repeatRarity
const relicPool = Object.keys(recruitsRelics) as (keyof typeof recruitsRelics)[]

function lootVariation(seed: number, seat: number, salt: number): number {
  let bits = seed ^ Math.imul(seat, salt)
  bits = Math.imul(bits ^ (bits >>> 16), 0x45d9f3b)
  bits = Math.imul(bits ^ (bits >>> 16), 0x45d9f3b)
  return ((bits ^ (bits >>> 16)) >>> 0) / 0x100000000
}

function repeatRelicFor(zone: ZoneId, challenge: boolean, seat: number, roll: number, family?: number): RelicId {
  const tier = family === undefined ? undefined : equipmentTier(family)
  if (tier) return roll < 0.5 ? tier.weapon : tier.armor
  if (challenge && bosses[zone].level >= rarityDrops.fullPoolEnemyLevel) return relicPool[Math.floor(roll * relicPool.length)]!
  if (roll < rarityDrops.localRelicChance) return zones[zone].relic
  return seat % 2 ? 'ember-loop' : 'hollow-loop'
}

function repeatRarityFor(relic: RelicId, enemyLevel: number, challenge: boolean, roll: number): Rarity {
  const weights = challenge ? rarityDrops.challengeWeights : rarityDrops.normalWeights
  const eligible = rarities.filter((rarity) => weights[rarity] > 0 && enemyLevel >= rarityDrops.minEnemyLevel[rarity])
  const base = relicSpec(relic).rarity
  let remaining = roll * eligible.reduce((total, rarity) => total + weights[rarity], 0)
  for (const rarity of eligible) {
    remaining -= weights[rarity]
    if (remaining < 0) return rarityRank(rarity) >= rarityRank(base) ? rarity : base
  }
  return base
}

export function expeditionSpoils(attempt: Attempt, zone: ZoneId, first: boolean): Spoil[] {
  const spec = zones[zone]
  return Array.from({ length: zone === 'nest' ? attempt.teamSize ?? 2 : 1 }, (_, index) => {
    const seat = index + 1
    const chance = Math.min(1, spec.rate + (attempt.challenge ? challengeBonus : 0))
    const roll = lootRoll(attempt.seed, seat)
    const rewards: Spoil['rewards'] = { ...spec.loot, marks: spec.marks * (attempt.challenge ? balance.loot.challengeMarksMultiplier : 1) }
    const tier = attempt.tier === undefined ? undefined : equipmentTier(attempt.tier)
    if (tier) rewards[tier.materialId] = balance.loot.tierResiduePerClear
    if (roll < chance) rewards[roll < chance * balance.loot.voidShare ? 'core-void' : 'core-pest'] = 1
    if (first && zone !== 'nest') {
      rewards.ichor = (rewards.ichor ?? 0) + balance.loot.firstClear.ichor
      rewards['curse-core'] = balance.loot.firstClear['curse-core']
    }
    const challenge = !!attempt.challenge
    const relic = first ? spec.relic : roll < balance.loot.repeatRelicChance
      ? repeatRelicFor(zone, challenge, seat, lootVariation(attempt.seed, seat, 0x19a6bb73), tier?.id) : null
    if (!relic) return { seat, rewards, relic }
    const rarity = first ? relicSpec(relic).rarity : repeatRarityFor(relic, tier?.minLevel ?? bosses[zone].level, challenge, lootVariation(attempt.seed, seat, 0x6b0a4851))
    return { seat, rewards, relic, rarity }
  })
}

export function rewardExpedition(profile: Profile, attempt: Attempt, zone: ZoneId, score?: BattleScore): Profile {
  const previous = profile.campaign.zones[zone]
  const first = !previous?.clears
  const stars = 1 + Number(!!score && score.rounds <= zones[zone].ratingRounds)
    + Number(!!score && score.fallen <= (zone === 'nest' ? 1 : 0) && score.corrosion <= 1)
  const spoils = expeditionSpoils(attempt, zone, first)
  const own = spoils[0]!
  let relicary = addStock(profile.relicary, own.rewards)
  if (own.relic) relicary = addRelic(relicary, own.relic, `exp-${attempt.id}`, zone, own.rarity)
  if (zone === 'watch' && first) relicary = addRelic(relicary, 'ember-loop', 'ember-loop', zone)
  if (zone === 'hollow' && first) relicary = addRelic(relicary, 'hollow-loop', 'hollow-loop', zone)
  return {
    ...profile,
    pending: null,
    relicary,
    campaign: {
      ...profile.campaign,
      zones: { ...profile.campaign.zones, [zone]: { clears: (previous?.clears ?? 0) + 1, stars: Math.max(stars, previous?.stars ?? 0) } },
      last: { attempt: attempt.id, zone, stars, first, spoils },
    },
  }
}

export function sweepZone(profile: Profile, zone: ZoneId, now: number): Profile {
  const day = localDay(now)
  if (profile.pending || zone === 'nest' || profile.campaign.zones[zone]?.stars !== 3) throw new Error('A varredura exige nota máxima no solo.')
  if (energyLeft(profile.campaign, now) < sweepCost) throw new Error('Energia diária insuficiente.')
  const sameDay = day <= profile.campaign.chargeDay
  return {
    ...profile,
    relicary: addStock(profile.relicary, { ash: balance.dungeonRewards.sweep.ash }),
    campaign: { ...profile.campaign, chargeDay: sameDay ? profile.campaign.chargeDay : day,
      usedEnergy: (sameDay ? profile.campaign.usedEnergy : 0) + sweepCost },
  }
}

export function redeemEnergy(profile: Profile, now: number): Profile {
  if (profile.pending || energyLeft(profile.campaign, now) >= dailyEnergy) throw new Error('A energia diária já está cheia.')
  return { ...profile, relicary: addStock(profile.relicary, { energy: -1 }), campaign: { ...profile.campaign, usedEnergy: profile.campaign.usedEnergy - 1 } }
}

export function exchangeCore(profile: Profile, kind: 'pest' | 'void'): Profile {
  if (profile.pending || !profile.campaign.zones.nest?.clears) throw new Error('Conclua o Ninho da Ruptura para usar o Altar.')
  return { ...profile, relicary: addStock(profile.relicary, { marks: -coreExchange, [`core-${kind}`]: 1 }) }
}
