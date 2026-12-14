import { balance } from '../content/balance'
import { bosses } from '../content/bosses'
import { challengeBonus, cisternCover, coreExchange, dailyEnergy, frostAmbush, galleryFlood, quarantineEvacuation, substationIsolation, sweepCost, tunnelSignal, zones, type ZoneId } from '../content/campaign'
import { equipmentTier, tierChallengeZone } from '../content/equipment-tiers'
import { isDungeonDifficulty, type DungeonDifficulty } from '../content/dungeon-modes'
import { dungeonModeKey, dungeonRoute, type DungeonProgressKey } from '../content/dungeons'
import { isRarity, rarityRank, type Rarity } from '../content/rarities'
import { relicSpec, type RelicId, type StockId } from '../content/relics'
import type { Attempt, Profile } from './profile'
import { addRelic, addStock, isRelicId, isStock } from './relicary'
import { levelFor } from './experience'
import type { dungeonRewardQuote } from './dungeons'
import { firstForgeOpen, firstForgePiece, firstForgeReward, firstForgeSupplies, firstForgeZone } from './first-forge'
import { appendLoot, battleLootTables, gearOdds, gearStreak, isLootAward, lootRandom, rollEnemyEquipment, rollEquipment, rollStock, stockAwards, stockFromAwards,
  dungeonGearOdds, rollDungeonEquipment, type GearAward, type LootAward } from './loot'

interface RecordOfZone { clears: number; stars: number; rescued?: true; signalRestored?: true; isolated?: true; drained?: true; covered?: true; dodged?: true }
export interface Spoil {
  seat: number
  rewards: Partial<Record<StockId, number>>
  relic: RelicId | null
  rarity?: Rarity
  enemyGear?: GearAward[]
}

export interface Campaign {
  zones: Partial<Record<ZoneId, RecordOfZone>>
  firstForge?: 'supplied' | 'complete'
  dungeons?: Partial<Record<DungeonProgressKey, RecordOfZone>>
  chargeDay: string
  usedEnergy: number
  last: { attempt: number; zone: ZoneId; stars: number; first: boolean; spoils: Spoil[]; tier?: number; difficulty?: DungeonDifficulty } | null
}

export interface BattleScore {
  rounds: number
  fallen: number
  corrosion: number
  reinforced?: boolean
  rescued?: boolean
  signalRestored?: boolean
  isolated?: boolean
  drained?: boolean
  covered?: boolean
  dodged?: boolean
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
  const progress = (entry: unknown) => record(entry) && count(entry.clears) && count(entry.stars, 3)
    && (entry.rescued === undefined || entry.rescued === true)
    && (entry.signalRestored === undefined || entry.signalRestored === true)
    && (entry.isolated === undefined || entry.isolated === true)
    && (entry.dodged === undefined || entry.dodged === true)
    && (entry.covered === undefined || entry.covered === true)
    && (entry.drained === undefined || entry.drained === true)
  const valid = (value.firstForge === undefined || value.firstForge === 'supplied' || value.firstForge === 'complete')
    && Object.entries(value.zones).every(([id, zone]) => isZone(id) && progress(zone))
    && (value.dungeons === undefined || (record(value.dungeons) && Object.entries(value.dungeons).every(([key, entry]) => {
      const [tier, mode] = key.split(':')
      return isDungeonDifficulty(mode) && !!dungeonRoute(Number(tier)) && key === dungeonModeKey(Number(tier), mode) && progress(entry)
    })))
  if (!valid || value.last === null) return valid
  const last = value.last
  return record(last) && count(last.attempt) && isZone(last.zone) && count(last.stars, 3) && typeof last.first === 'boolean'
    && (last.difficulty === undefined || (isDungeonDifficulty(last.difficulty) && count(last.tier) && dungeonRoute(last.tier)?.zone === last.zone))
    && Array.isArray(last.spoils) && last.spoils.length >= 1 && last.spoils.length <= 4
    && last.spoils.every((loot) => record(loot) && count(loot.seat, 4) && loot.seat > 0 && record(loot.rewards)
      && Object.entries(loot.rewards).every(([id, amount]) => isStock(id) && count(amount))
      && (loot.relic === null || isRelicId(loot.relic))
      && (loot.rarity === undefined || (isRelicId(loot.relic) && isRarity(loot.rarity)
        && rarityRank(loot.rarity) >= rarityRank(relicSpec(loot.relic).rarity)))
      && (loot.enemyGear === undefined || (Array.isArray(loot.enemyGear) && loot.enemyGear.length <= 3
        && loot.enemyGear.every((award) => isLootAward(award) && award.kind === 'equipment' && award.source.startsWith('enemy:')))))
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

export function repeatableExpeditionAwards(zone: ZoneId, challenge: boolean, tierId?: number) {
  const spec = zones[zone]
  const tier = tierId === undefined ? undefined : equipmentTier(tierId)
  const awards = stockAwards({ ...spec.loot, marks: spec.marks * (challenge ? balance.loot.challengeMarksMultiplier : 1) },
    `dungeon:${zone}:guaranteed`)
  if (tier) awards.push(...stockAwards({ [tier.materialId]: balance.loot.tierResiduePerClear }, `tier:${tier.id}`))
  return awards
}

function resolveSpoils(attempt: Attempt, zone: ZoneId, first: boolean, heroLevel: number, misses: number) {
  const spec = zones[zone]
  const tables = battleLootTables(attempt)
  const key = gearStreak(zone, !!attempt.challenge, attempt.tier)
  return Array.from({ length: zone === 'nest' ? attempt.teamSize ?? 2 : 1 }, (_, index) => {
    const seat = index + 1
    const chance = Math.min(1, spec.rate + (attempt.challenge ? challengeBonus : 0))
    const coreRoll = lootRandom(attempt.seed, seat, 'boss:core')
    const awards = repeatableExpeditionAwards(zone, !!attempt.challenge, attempt.tier)
    if (coreRoll < chance) awards.push(...stockAwards({
      [coreRoll < chance * balance.loot.voidShare ? 'core-void' : 'core-pest']: 1,
    }, `boss:${zone}:core`))
    if (first && zone !== 'nest') awards.push(...stockAwards(balance.loot.firstClear, `dungeon:${zone}:first`))
    awards.push(...rollStock(tables, attempt.seed, seat, heroLevel))

    const playerMisses = seat === 1 ? misses : 0
    const gear = first ? { relic: spec.relic, rarity: relicSpec(spec.relic).rarity, protected: false }
      : rollEquipment(attempt, zone, heroLevel, seat, playerMisses)
    const enemyGear = rollEnemyEquipment(tables, attempt, heroLevel, seat)
    const spoil: Spoil = {
      seat, rewards: stockFromAwards(awards), relic: gear?.relic ?? null,
      ...(gear ? { rarity: gear.rarity } : {}), ...(enemyGear.length ? { enemyGear } : {}),
    }
    const eligible = !first && gearOdds(zone, heroLevel, !!attempt.challenge, attempt.tier, misses).baseChance > 0
    const pityAfter = balance.loot.equipment.pityAfter
    const streak = eligible && pityAfter > 0 ? { key, misses: gear ? 0 : Math.min(pityAfter - 1, playerMisses + 1) } : undefined
    return { spoil, awards, streak, protectedDrop: gear?.protected ?? false }
  })
}

export function expeditionSpoils(attempt: Attempt, zone: ZoneId, first: boolean, heroLevel = bosses[zone].level): Spoil[] {
  return resolveSpoils(attempt, zone, first, heroLevel, 0).map(({ spoil }) => spoil)
}

export function rewardExpedition(profile: Profile, attempt: Attempt, zone: ZoneId, heroLevel: number, now: number,
  currency: LootAward[], score?: BattleScore): Profile {
  const previous = profile.campaign.zones[zone]
  const first = !previous?.clears
  const stars = 1 + Number(!!score && score.rounds <= zones[zone].ratingRounds)
    + Number(!!score && score.fallen <= (zone === 'nest' ? 1 : 0) && score.corrosion <= 1)
  const key = gearStreak(zone, !!attempt.challenge, attempt.tier)
  const misses = profile.loot?.misses[key] ?? 0
  const resolved = resolveSpoils(attempt, zone, first, heroLevel, misses)
  const spoils = resolved.map(({ spoil }) => spoil)
  const own = resolved[0]!
  const dodged = attempt.frostAmbush && score?.dodged && !previous?.dodged
  if (dodged) {
    const item = frostAmbush.reward
    own.spoil.rewards[item] = (own.spoil.rewards[item] ?? 0) + 1
    own.awards.push(...stockAwards({ [item]: 1 }, 'mission:frost-ambush'))
  }
  const covered = attempt.cisternCover && score?.covered && !previous?.covered
  if (covered) {
    const item = cisternCover.reward
    own.spoil.rewards[item] = (own.spoil.rewards[item] ?? 0) + 1
    own.awards.push(...stockAwards({ [item]: 1 }, 'mission:cistern-cover'))
  }
  const drained = attempt.floodgate && score?.drained && !previous?.drained
  if (drained) {
    const item = galleryFlood.reward
    own.spoil.rewards[item] = (own.spoil.rewards[item] ?? 0) + 1
    own.awards.push(...stockAwards({ [item]: 1 }, 'mission:gallery-floodgate'))
  }
  const isolated = attempt.isolation && score?.isolated && !previous?.isolated
  if (isolated) {
    const item = substationIsolation.reward
    own.spoil.rewards[item] = (own.spoil.rewards[item] ?? 0) + 1
    own.awards.push(...stockAwards({ [item]: 1 }, 'mission:substation-isolation'))
  }
  const signalRestored = attempt.signal && score?.signalRestored && !previous?.signalRestored
  if (signalRestored) {
    const item = tunnelSignal.reward
    own.spoil.rewards[item] = (own.spoil.rewards[item] ?? 0) + 1
    own.awards.push(...stockAwards({ [item]: 1 }, 'mission:tunnel-signal'))
  }
  const rescued = attempt.evacuation && score?.rescued && !previous?.rescued
  if (rescued) {
    const item = quarantineEvacuation.reward
    own.spoil.rewards[item] = (own.spoil.rewards[item] ?? 0) + 1
    own.awards.push(...stockAwards({ [item]: 1 }, 'mission:quarantine-rescue'))
  }
  const signature = balance.crafting.signature
  if (zone === tierChallengeZone && attempt.tier === signature.tier && !profile.relicary.stock[signature.blueprint]) {
    own.spoil.rewards[signature.blueprint] = 1
    own.awards.push(...stockAwards({ [signature.blueprint]: 1 }, `dungeon:${zone}:project`))
  }
  const { relic, rarity } = own.spoil
  let relicary = addStock(profile.relicary, own.spoil.rewards)
  const firstForge = zone === firstForgeZone && firstForgeOpen(profile)
  const forgedPiece = firstForge && firstForgePiece(profile)
  if (firstForge && !forgedPiece) {
    const supplies = firstForgeSupplies({ ...profile, relicary })
    for (const award of stockAwards(supplies, firstForgeReward)) {
      own.spoil.rewards[award.item] = (own.spoil.rewards[award.item] ?? 0) + award.amount
      own.awards.push(award)
    }
    relicary = addStock(relicary, supplies)
  }
  const awards: LootAward[] = [...currency, ...own.awards,
    ...stockAwards({ 'profaned-thread': balance.dungeonRewards.expeditionEvent.threads }, 'event:expedition:guaranteed')]
  if (relic && rarity) {
    const acquired = addRelic(relicary, relic, `exp-${attempt.id}`, zone, rarity)
    if (acquired !== relicary) awards.push({ kind: 'equipment', item: relic, rarity, amount: 1, source: first ? `dungeon:${zone}:first` : `boss:${zone}:equipment` })
    relicary = acquired
  }
  const extra = first ? (zone === 'watch' ? 'ember-loop' : zone === 'hollow' ? 'hollow-loop' : undefined) : undefined
  if (extra) {
    const acquired = addRelic(relicary, extra, extra, zone)
    if (acquired !== relicary) awards.push({ kind: 'equipment', item: extra, rarity: relicSpec(extra).rarity, amount: 1, source: `dungeon:${zone}:first` })
    relicary = acquired
  }
  for (const [index, award] of (own.spoil.enemyGear ?? []).entries()) {
    const acquired = addRelic(relicary, award.item, `exp-${attempt.id}-enemy-${index}`, zone, award.rarity)
    if (acquired !== relicary) awards.push(award)
    relicary = acquired
  }
  return appendLoot({
    ...profile,
    pending: null,
    relicary,
    campaign: {
      ...profile.campaign,
      ...(firstForge ? { firstForge: forgedPiece && forgedPiece.key === relicary.slots.mantle ? 'complete' : 'supplied' } : {}),
      zones: { ...profile.campaign.zones, [zone]: { clears: (previous?.clears ?? 0) + 1, stars: Math.max(stars, previous?.stars ?? 0),
        ...(rescued || previous?.rescued ? { rescued: true as const } : {}),
        ...(signalRestored || previous?.signalRestored ? { signalRestored: true as const } : {}),
        ...(isolated || previous?.isolated ? { isolated: true as const } : {}),
        ...(dodged || previous?.dodged ? { dodged: true as const } : {}),
        ...(covered || previous?.covered ? { covered: true as const } : {}),
        ...(drained || previous?.drained ? { drained: true as const } : {}) } },
      last: { attempt: attempt.id, zone, stars, first, spoils },
    },
  }, {
    id: `battle-${attempt.id}`, at: now, awards, protected: own.protectedDrop,
    context: { seed: attempt.seed, heroLevel, challenge: attempt.challenge, tier: attempt.tier, first, misses },
  }, own.streak)
}

export function rewardDungeon(profile: Profile, attempt: Attempt, quote: NonNullable<ReturnType<typeof dungeonRewardQuote>>, heroLevel: number,
  now: number, currency: LootAward[], score?: BattleScore): Profile {
  const { route, difficulty, history, first, progress, stock, rules } = quote
  const { tier, zone } = route
  const source = `dungeon:${progress}`
  const misses = profile.loot?.misses[source] ?? 0
  const odds = dungeonGearOdds(quote, heroLevel, misses)
  const loot = rollStock(battleLootTables(attempt), attempt.seed, 1, heroLevel)
  const guaranteed = { ...stock }
  const signature = balance.crafting.signature
  if (tier.id === signature.tier && !profile.relicary.stock[signature.blueprint]) guaranteed[signature.blueprint] = 1
  const drops = [...stockAwards(guaranteed, source), ...loot]
  const gear = rollDungeonEquipment(quote, attempt.seed, heroLevel, misses)
  const materials = stockFromAwards(drops)
  let relicary = addStock(profile.relicary, materials)
  if (gear) relicary = addRelic(relicary, gear.item, `exp-${attempt.id}`, 'dungeon', gear.rarity)
  const stars = 1 + Number(!!score && score.rounds <= zones[zone].ratingRounds + rules.levelOffset)
    + Number(!!score && score.fallen === 0 && score.corrosion <= 1)
  const limit = balance.loot.equipment.pityAfter
  const streak = limit > 0 ? { key: source, misses: gear ? 0 : Math.min(limit - 1, misses + 1) } : undefined
  return appendLoot({
    ...profile, pending: null, relicary, campaign: {
      ...profile.campaign, dungeons: { ...profile.campaign.dungeons, [progress]: { clears: (history?.clears ?? 0) + 1, stars: Math.max(stars, history?.stars ?? 0) } },
      last: { attempt: attempt.id, zone, tier: tier.id, difficulty, stars, first,
        spoils: [{ seat: 1, rewards: materials, relic: gear?.item ?? null, ...(gear ? { rarity: gear.rarity } : {}) }] },
    },
  }, {
    id: `battle-${attempt.id}`, at: now, protected: odds.protectedDrop, awards: [...currency, ...drops, ...(gear ? [gear] : []),
      ...stockAwards({ 'profaned-thread': balance.dungeonRewards.expeditionEvent.threads }, 'event:expedition:guaranteed')],
    context: { seed: attempt.seed, heroLevel, tier: tier.id, difficulty, first, misses },
  }, streak)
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
