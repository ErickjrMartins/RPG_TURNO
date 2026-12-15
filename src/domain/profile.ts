import { heroFormationSlot } from './formation'
import type { GearSlot, RelicId } from '../content/relics'
import { balance } from '../content/balance'
import { encounters, troops, type EncounterId, type TroopId } from '../content/adventure'
import { classIds, classes, type ClassId, type Presentation } from '../content/classes'
import { equipmentTier, tierChallengeZone } from '../content/equipment-tiers'

import { isCity, newCity, updateCity, type City } from './city'
import { grantCredits, isEconomyDay, type EconomyDay } from './economy'
import { maxBuildingLevel } from '../content/city'
import { isCampaign, isZone, newCampaign, rewardDungeon, rewardExpedition, tierChallengeBlock, zoneUnlocked, type BattleScore, type Campaign } from './campaign'
import { isDungeonDifficulty, type DungeonDifficulty } from '../content/dungeon-modes'
import { dungeonRoute } from '../content/dungeons'
import { dungeonBlock, dungeonRewardQuote } from './dungeons'
import { eventMission, isEvents, newEvents, relayContractPending, relayContractThreads, type Events } from './events'
import { isWardrobe, newWardrobe, styleBonuses, type Wardrobe } from './wardrobe'
import { relicSpec } from '../content/relics'
import { addRelic, addStock, equipRelic, gearBonuses, isRelicary, isRelicId, newRelicary, preserveMantleLook, quickEquipSlot, type Relicary } from './relicary'

import { startingMageLoadout, validMageLoadout, validMageRanks, type MageLoadout, type MageRanks } from './mage'

import { isBindings, newBindings, rewardBinding, type Bindings } from './bindings'
import { gainExperience, levelFor, migrateLegacyXp } from './experience'
import { victoryExperience } from './experience-rewards'
import { equipmentBlock, type GearWearer } from './equipment-scaling'
import { isFirstForgePiece } from './first-forge'
import { appendLoot, battleLootTables, isLootState, rollEnemyEquipment, rollStock, stockAwards, stockFromAwards, type LootAward, type LootState } from './loot'

export { levelFor } from './experience'

export const schemaVersion = 10

export interface Hero {
  name: string
  classId: ClassId
  presentation: Presentation
  xp: number
}

export interface Attempt {
  id: number
  encounter: EncounterId
  seed: number
  challenge?: true
  evacuation?: true
  signal?: true
  isolation?: true
  floodgate?: true
  cisternCover?: true
  frostAmbush?: true
  tier?: number
  teamSize?: number
  difficulty?: DungeonDifficulty
}

export interface Recruit {
  id: TroopId
  slot: number
  level: number
}

export interface Profile {
  schemaVersion: typeof schemaVersion
  revision: string
  hero: Hero
  gold: number
  supplies: number
  pending: Attempt | null
  nextAttempt: number
  completed: EncounterId[]
  relicary: Relicary
  recruits: Recruit[]
  city: City
  campaign: Campaign
  wardrobe: Wardrobe
  events: Events
  bindings: Bindings
  mageRanks: MageRanks
  mageLoadout: MageLoadout | null
  loot?: LootState
  economyDay?: EconomyDay
  nextCraft?: number
  gearGoal?: { tier: number; difficulty: DungeonDifficulty; item: RelicId }
}

export function validName(name: string): boolean {
  return name.trim().length >= 2 && name.trim().length <= 24 && !/[\u0000-\u001f\u007f]/u.test(name)
}

export function heroGearWearer(hero: Hero) {
  return { owner: 'hero' as const, classId: hero.classId, level: levelFor(hero.xp) }
}

export function attributesFor(profile: Profile) {
  const base = classes[profile.hero.classId].attributes
  const wearer = heroGearWearer(profile.hero)
  const gear = gearBonuses(profile.relicary, wearer)
  const clothes = styleBonuses(profile.wardrobe)
  const growth = wearer.level - 1
  const { heroGrowth, lineage } = balance.character
  const perLevel = heroGrowth.overrides[profile.hero.classId] ?? heroGrowth.standard
  return {
    hp: base.hp + growth * perLevel.hp + gear.hp + clothes.hp,
    power: base.power + growth * perLevel.power + gear.power + clothes.power + (profile.relicary.lineage === 'pest' ? lineage.pestPower : 0),
    defense: base.defense + growth * perLevel.defense + gear.defense + clothes.defense,
    precision: gear.precision,
    resistance: gear.resistance + (profile.relicary.lineage === 'void' ? lineage.voidResistance : 0),
    affinity: gear.affinity,
    speed: base.speed,
    criticalChance: gear.criticalChance,
    damageReduction: gear.damageReduction,
    speedBonus: gear.speedBonus,
  }
}

export function newProfile(name: string, classId: ClassId, presentation: Presentation): Profile {
  const normalizedName = name.trim()
  if (!validName(normalizedName)) throw new Error('Use de 2 a 24 caracteres no nome.')
  return {
    schemaVersion,
    revision: '',
    hero: { name: normalizedName, classId, presentation, xp: 0 },
    gold: 0,
    supplies: 0,
    pending: null,
    nextAttempt: 1,
    completed: [],
    relicary: newRelicary(),
    recruits: [],
    city: newCity(),
    campaign: newCampaign(),
    wardrobe: newWardrobe(),
    events: newEvents(),
    bindings: newBindings(),
    mageRanks: {},
    mageLoadout: classId === 'mage' ? startingMageLoadout() : null,
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function isCount(value: unknown): value is number {
  return typeof value === 'number' && Number.isSafeInteger(value) && value >= 0
}

function isHero(value: unknown): value is Hero {
  return isRecord(value)
    && typeof value.name === 'string'
    && validName(value.name)
    && classIds.some((id) => id === value.classId)
    && (value.presentation === 'masculine' || value.presentation === 'feminine')
    && isCount(value.xp)
}

function isEncounter(value: unknown): value is EncounterId {
  return typeof value === 'string' && Object.hasOwn(encounters, value)
}

export function isTroop(value: unknown): value is TroopId {
  return typeof value === 'string' && Object.hasOwn(troops, value)
}

function validSlot(value: unknown): value is number {
  return isCount(value) && value < 6 && value !== heroFormationSlot
}

function isRecruit(value: unknown): value is Recruit {
  return isRecord(value) && isTroop(value.id) && validSlot(value.slot)
    && isCount(value.level) && value.level >= 1 && value.level <= maxBuildingLevel
}

function isAttempt(value: unknown): value is Attempt {
  return isRecord(value) && isCount(value.id) && value.id > 0 && isEncounter(value.encounter)
    && isCount(value.seed) && value.seed <= 0xffffffff
    && (value.frostAmbush === undefined || (value.frostAmbush === true && value.encounter === 'frostpath'
      && value.difficulty === undefined && value.challenge === undefined && value.tier === undefined))
    && (value.cisternCover === undefined || (value.cisternCover === true && value.encounter === 'mothvault'
      && value.difficulty === undefined && value.challenge === undefined && value.tier === undefined))
    && (value.floodgate === undefined || (value.floodgate === true && value.encounter === 'drowned'
      && value.difficulty === undefined && value.challenge === undefined && value.tier === undefined))
    && (value.isolation === undefined || (value.isolation === true && value.encounter === 'core'
      && value.difficulty === undefined && value.challenge === undefined && value.tier === undefined))
    && (value.signal === undefined || (value.signal === true && value.encounter === 'hollow'
      && value.difficulty === undefined && value.challenge === undefined && value.tier === undefined))
    && (value.evacuation === undefined || (value.evacuation === true && value.encounter === 'watch'
      && value.difficulty === undefined && value.challenge === undefined && value.tier === undefined))
    && (value.challenge === undefined || (value.challenge === true && isZone(value.encounter)))
    && (value.difficulty === undefined
      ? value.tier === undefined || (value.challenge === true && value.encounter === tierChallengeZone
        && isCount(value.tier) && value.tier > 1 && !!equipmentTier(value.tier))
      : isDungeonDifficulty(value.difficulty) && value.challenge === undefined && value.teamSize === undefined
        && isCount(value.tier) && dungeonRoute(value.tier)?.zone === value.encounter)
    && (value.teamSize === undefined || (value.encounter === 'nest' && isCount(value.teamSize) && value.teamSize >= 2 && value.teamSize <= 4))
}

export function isProfile(value: unknown): value is Profile {
  if (!isRecord(value) || value.schemaVersion !== schemaVersion || !isHero(value.hero)) return false
  const { completed, recruits, nextAttempt, pending } = value
  const mage = value.hero.classId === 'mage'
  return validMageRanks(value.mageRanks, value.hero.xp, mage) && validMageLoadout(value.mageLoadout, value.mageRanks, mage)
    && (value.loot === undefined || isLootState(value.loot))
    && (value.economyDay === undefined || isEconomyDay(value.economyDay))
    && (value.gearGoal === undefined || (isRecord(value.gearGoal) && isCount(value.gearGoal.tier) && !!dungeonRoute(value.gearGoal.tier)
      && isDungeonDifficulty(value.gearGoal.difficulty) && isRelicId(value.gearGoal.item)))
    && (value.nextCraft === undefined || (isCount(value.nextCraft) && value.nextCraft > 0))
    && isCity(value.city) && isRelicary(value.relicary) && isCampaign(value.campaign) && isWardrobe(value.wardrobe) && isEvents(value.events) && typeof value.revision === 'string' && isCount(value.gold) && isCount(value.supplies)
    && isCount(nextAttempt) && nextAttempt > 0
    && Array.isArray(completed) && completed.every(isEncounter) && new Set(completed).size === completed.length
    && isBindings(value.bindings, completed)
    && Array.isArray(recruits) && recruits.every(isRecruit) && new Set(recruits.map((unit) => unit.id)).size === recruits.length
    && new Set(recruits.map((unit) => unit.slot)).size === recruits.length
    && (pending === null || (isAttempt(pending) && pending.id < nextAttempt && !completed.includes(pending.encounter)))
}

export function decodeProfile(value: unknown): Profile | null {
  if (isProfile(value)) return value
  if (!isRecord(value) || !isHero(value.hero)) return null
  const hero = { ...value.hero, xp: migrateLegacyXp(value.hero.xp) }
  if (value.schemaVersion === 9) {
    const migrated = { ...value, schemaVersion, hero }
    return isProfile(migrated) ? migrated : null
  }
  const bindings = newBindings()
  if (value.schemaVersion === 8) {
    const migrated = { ...value, schemaVersion, hero, bindings }
    return isProfile(migrated) ? migrated : null
  }
  const mageLoadout = hero.classId === 'mage' ? startingMageLoadout() : null
  if (value.schemaVersion === 7) {
    const migrated = { ...value, schemaVersion, hero, bindings, mageLoadout }
    return isProfile(migrated) ? migrated : null
  }
  if (value.schemaVersion === 4 || value.schemaVersion === 5 || value.schemaVersion === 6) {
    const migrated = { ...value, schemaVersion, hero, bindings, campaign: value.schemaVersion === 4 ? newCampaign() : value.campaign,
      wardrobe: value.schemaVersion === 6 ? value.wardrobe : newWardrobe(), events: value.schemaVersion === 6 ? value.events : newEvents(), mageRanks: {}, mageLoadout }
    return isProfile(migrated) ? migrated : null
  }
  if ((value.schemaVersion === 2 || value.schemaVersion === 3)
    && Array.isArray(value.recruits) && Array.isArray(value.inventory) && value.inventory.every(isRelicId)) {
    const { inventory, equipped, ...legacy } = value
    let relicary = inventory.reduce((bag, id) => addRelic(bag, id), newRelicary())
    if (isRelicId(equipped) && inventory.includes(equipped)) {
      relicary = equipRelic(relicary, equipped, relicSpec(equipped).slots[0]!)
    }
    const migrated = {
      ...legacy,
      schemaVersion,
      hero,
      bindings,
      relicary,
      campaign: newCampaign(),
      wardrobe: newWardrobe(),
      events: newEvents(),
      mageRanks: {},
      mageLoadout,
      city: legacy.schemaVersion === 2 ? newCity() : legacy.city,
      recruits: legacy.schemaVersion === 2 ? value.recruits.map((entry) => isRecord(entry) ? { ...entry, level: 1 } : entry) : value.recruits,
    }
    return isProfile(migrated) ? migrated : null
  }
  if (value.schemaVersion === 1
    && typeof value.revision === 'string' && isCount(value.gold) && isCount(value.supplies)) {
    return {
      ...newProfile(value.hero.name, value.hero.classId, value.hero.presentation),
      revision: value.revision,
      hero,
      gold: value.gold,
      supplies: value.supplies,
    }
  }
  return null
}

export function startAttempt(profile: Profile, encounter: EncounterId, seed: number, options: { challenge?: boolean; evacuation?: boolean; signal?: boolean; isolation?: boolean; floodgate?: boolean; cisternCover?: boolean; frostAmbush?: boolean; teamSize?: number; tier?: number; difficulty?: DungeonDifficulty } = {}): Profile {
  if (profile.pending) {
    if (profile.pending.encounter !== encounter || (options.signal === true && !profile.pending.signal)
        || (options.isolation === true && !profile.pending.isolation) || (options.floodgate === true && !profile.pending.floodgate)
        || (options.cisternCover === true && !profile.pending.cisternCover) || (options.frostAmbush === true && !profile.pending.frostAmbush)
        || (options.tier !== undefined && options.tier !== profile.pending.tier)
        || (options.difficulty !== undefined && options.difficulty !== profile.pending.difficulty)) {
      throw new Error('Conclua o encontro atual antes de abrir outro.')
    }
    return profile
  }
  if (options.frostAmbush && (encounter !== 'frostpath' || options.difficulty || options.challenge || options.cisternCover
    || options.floodgate || options.isolation || options.evacuation || options.signal || options.tier !== undefined || profile.campaign.zones.frostpath?.dodged)) {
    throw new Error('Esta operação na Cobertura está indisponível.')
  }
  if (options.cisternCover && (encounter !== 'mothvault' || options.difficulty || options.challenge || options.floodgate
    || options.isolation || options.evacuation || options.signal || options.tier !== undefined || profile.campaign.zones.mothvault?.covered)) {
    throw new Error('Esta operação de cobertura está indisponível.')
  }
  if (options.floodgate && (encounter !== 'drowned' || options.difficulty || options.challenge || options.isolation
    || options.evacuation || options.signal || options.tier !== undefined || profile.campaign.zones.drowned?.drained)) {
    throw new Error('Esta operação das comportas está indisponível.')
  }
  if (options.isolation && (encounter !== 'core' || options.difficulty || options.challenge || options.signal || options.evacuation || options.tier !== undefined
    || profile.campaign.zones.core?.isolated)) throw new Error('Esta operação na Subestação está indisponível.')
  if (options.signal && (encounter !== 'hollow' || options.difficulty || options.challenge || options.evacuation || options.tier !== undefined
    || profile.campaign.zones.hollow?.signalRestored)) throw new Error('Esta operação de sinal está indisponível.')
  if (options.evacuation && (encounter !== 'watch' || options.difficulty || options.challenge || options.tier !== undefined
    || profile.campaign.zones.watch?.rescued)) throw new Error('Esta operação de resgate está indisponível.')
  if (options.difficulty !== undefined) {
    const route = dungeonRoute(options.tier)
    if (!route || route.zone !== encounter || options.challenge || options.teamSize !== undefined || !isDungeonDifficulty(options.difficulty)) {
      throw new Error('Seleção de masmorra inválida.')
    }
    const blocked = dungeonBlock(profile, route.tier.id, options.difficulty)
    if (blocked) throw new Error(blocked)
  } else if (isZone(encounter) && !zoneUnlocked(profile, encounter)) throw new Error('Conclua o encontro anterior.')
  if (profile.completed.includes(encounter)) throw new Error('Este encontro já foi concluído.')
  if (encounter !== 'ruins' && !profile.completed.includes('ruins')) throw new Error(`Conclua a operação na ${encounters.ruins.name} primeiro.`)
  if (options.tier !== undefined && options.difficulty === undefined) {
    if (encounter !== tierChallengeZone || !options.challenge) throw new Error('Escolha um desafio de tier na Torre.')
    const blocked = tierChallengeBlock(profile, options.tier)
    if (blocked) throw new Error(blocked)
  }
  return {
    ...profile,
    pending: { id: profile.nextAttempt, encounter, seed,
      ...(options.frostAmbush ? { frostAmbush: true as const } : {}),
      ...(options.cisternCover ? { cisternCover: true as const } : {}),
      ...(options.floodgate ? { floodgate: true as const } : {}),
      ...(options.isolation ? { isolation: true as const } : {}),
      ...(options.signal ? { signal: true as const } : {}),
      ...(options.evacuation ? { evacuation: true as const } : {}),
      ...(options.challenge && isZone(encounter) ? { challenge: true as const } : {}),
      ...(options.tier !== undefined ? { tier: options.tier } : {}),
      ...(options.difficulty ? { difficulty: options.difficulty } : {}),
      ...(encounter === 'nest' ? { teamSize: Math.min(4, Math.max(2, Math.floor(options.teamSize ?? 2))) } : {}),
    },
    nextAttempt: profile.nextAttempt + 1,
  }
}

export function battleCreditTerms(profile: Profile, attempt: Pick<Attempt, 'encounter' | 'tier' | 'difficulty'>,
  dungeon = dungeonRewardQuote(profile, attempt)) {
  const { encounter } = attempt
  const repeat = dungeon ? !dungeon.first : isZone(encounter) && !!profile.campaign.zones[encounter]?.clears
  return { nominal: dungeon?.gold ?? encounters[encounter].reward.gold, budget: repeat ? 'repeat' as const : undefined }
}

export function settleAttempt(profile: Profile, attempt: Attempt, result: 'victory' | 'defeat', now = Date.now(), score?: BattleScore): Profile {
  const active = profile.pending
  if (active?.id !== attempt.id || active.encounter !== attempt.encounter || active.seed !== attempt.seed) {
    return profile
  }
  const encounter = active.encounter
  profile = updateCity(profile, now)
  if (result === 'defeat' || encounter === 'drill') return { ...profile, pending: null }
  const heroLevel = levelFor(profile.hero.xp)
  const dungeon = dungeonRewardQuote(profile, active)
  const xp = gainExperience(profile.hero.xp, dungeon?.xp ?? victoryExperience(profile, active))
  const xpGain = xp - profile.hero.xp
  profile = { ...profile, hero: { ...profile.hero, xp }, bindings: rewardBinding(profile.bindings) }
  const reward = encounters[encounter].reward
  const { nominal, budget } = battleCreditTerms(profile, active, dungeon)
  const funded = grantCredits(profile, nominal, now, budget)
  const supplies = dungeon?.supplies ?? reward.supplies
  const source = dungeon ? `dungeon:${dungeon.progress}` : `encounter:${encounter}`
  const currency: LootAward[] = ([
    { kind: 'gold', amount: funded.gold - profile.gold, source },
    { kind: 'xp', amount: xpGain, source },
    { kind: 'supplies', amount: supplies, source },
  ] satisfies LootAward[]).filter(({ amount }) => amount > 0)
  if (isZone(encounter)) {
    const prepared = { ...funded, supplies: profile.supplies + supplies }
    if (dungeon) return eventMission(rewardDungeon(prepared, active, dungeon, heroLevel, now, currency, score), now)
    const relayContract = encounter === 'hollow' && !!active.challenge && relayContractPending(prepared.events, now)
    if (relayContract) currency.push(...stockAwards({ 'profaned-thread': relayContractThreads }, 'event:relay-contract'))
    return eventMission(rewardExpedition(prepared, active, encounter, heroLevel, now, currency, score), now, relayContract)
  }
  const tables = battleLootTables(active, score?.reinforced)
  const materials = [
    ...stockAwards(balance.loot.fixed[encounter], source),
    ...rollStock(tables, active.seed, 1, heroLevel),
  ]
  const awards: LootAward[] = [...currency, ...materials]
  let relicary = addStock(profile.relicary, stockFromAwards(materials))
  if (reward.itemId) {
    const acquired = addRelic(relicary, reward.itemId, reward.itemId, encounter)
    if (acquired !== relicary) awards.push({ kind: 'equipment', item: reward.itemId, rarity: relicSpec(reward.itemId).rarity, amount: 1, source })
    relicary = acquired
  }
  for (const [index, award] of rollEnemyEquipment(tables, active, heroLevel, 1).entries()) {
    relicary = addRelic(relicary, award.item, `exp-${active.id}-enemy-${index}`, encounter, award.rarity)
    awards.push(award)
  }
  return appendLoot({
    ...funded,
    pending: null,
    completed: [...profile.completed, encounter],
    supplies: profile.supplies + reward.supplies,
    relicary,
    city: profile.city.farm.since === null ? { ...profile.city, farm: { stored: 0, since: now } } : profile.city,
  }, { id: `battle-${active.id}`, at: now, awards, protected: false, context: { seed: active.seed, heroLevel, first: true } })
}

export function hire(profile: Profile, id: TroopId): Profile {
  const troop = troops[id]
  if (!profile.completed.includes('ruins') || profile.pending) throw new Error('O recrutamento está indisponível.')
  if (profile.recruits.some((unit) => unit.id === id)) throw new Error('Esta tropa já está na sua formação.')
  if (profile.gold < troop.gold || profile.supplies < troop.supplies) throw new Error('Recursos insuficientes.')
  const preferred = id === 'sentry' ? [0, 2, 3, 4, 5] : [4, 3, 5, 0, 2]
  const slot = preferred.find((position) => profile.recruits.every((unit) => unit.slot !== position))
  if (slot === undefined) throw new Error('A formação está cheia.')
  return {
    ...profile,
    gold: profile.gold - troop.gold,
    supplies: profile.supplies - troop.supplies,
    recruits: [...profile.recruits, { id, slot, level: 1 }],
  }
}

export function moveRecruit(profile: Profile, id: TroopId, slot: number): Profile {
  if (profile.pending || !validSlot(slot)) throw new Error('Posição indisponível.')
  if (!profile.recruits.some((unit) => unit.id === id)) throw new Error('Recrute esta tropa primeiro.')
  if (profile.recruits.some((unit) => unit.id !== id && unit.slot === slot)) throw new Error('Uma tropa já ocupa esta posição.')
  return { ...profile, recruits: profile.recruits.map((unit) => unit.id === id ? { ...unit, slot } : unit) }
}

export function equip(profile: Profile, key: string, slot?: Parameters<typeof equipRelic>[2]): Profile {
  if (profile.pending) throw new Error('Equipe a relíquia na base.')
  const item = profile.relicary.relics.find((entry) => entry.key === key)
  if (!item) throw new Error('Esta relíquia está indisponível.')
  const defaultSlot = quickEquipSlot(profile.relicary, item)
  const destination = slot ?? defaultSlot
  let wearer: GearWearer = heroGearWearer(profile.hero)
  if (isTroop(destination)) {
    const recruit = profile.recruits.find((entry) => entry.id === destination)
    if (!recruit) throw new Error('Recrute a tropa primeiro.')
    wearer = { owner: recruit.id, level: recruit.level }
  }
  const blocked = equipmentBlock(item, wearer)
  if (blocked) throw new Error(blocked)
  if (!slot && profile.relicary.slots[defaultSlot] === key) return profile
  const relicary = equipRelic(profile.relicary, key, destination)
  const campaign = profile.campaign.firstForge === 'supplied' && relicary.slots.mantle === key && isFirstForgePiece(item)
    ? { ...profile.campaign, firstForge: 'complete' as const }
    : profile.campaign
  return { ...profile, relicary, campaign }
}

export function unequip(profile: Profile, slot: GearSlot, key: string): Profile {
  if (profile.pending) throw new Error('Desequipe a relíquia na base.')
  if (profile.relicary.slots[slot] !== key) throw new Error('O equipamento deste slot já mudou.')
  const slots = { ...profile.relicary.slots }
  delete slots[slot]
  return { ...profile, relicary: preserveMantleLook(profile.relicary, { ...profile.relicary, slots }) }
}

export function expandRelicary(profile: Profile): Profile {
  const { expansionCredits, expansionSlots, maxCapacity } = balance.economy.inventory
  if (profile.pending) throw new Error('Expanda o Relicário na base.')
  if (profile.gold < expansionCredits || profile.relicary.capacity + expansionSlots > maxCapacity) {
    throw new Error('Espaço ou créditos insuficientes.')
  }
  return { ...profile, gold: profile.gold - expansionCredits, relicary: { ...profile.relicary, capacity: profile.relicary.capacity + expansionSlots } }
}

export function trainingCost(level: number) {
  const cost = balance.economy.troopTrainingPerLevel
  return { gold: cost.gold * level, supplies: cost.supplies * level }
}

export function trainRecruit(profile: Profile, id: TroopId): Profile {
  const recruit = profile.recruits.find((entry) => entry.id === id)
  if (!recruit || profile.pending) throw new Error('Treinamento indisponível.')
  if (recruit.level >= profile.city.buildings.barracks.level) {
    throw new Error('Melhore o Quartel para aumentar o limite de treinamento.')
  }
  const { gold, supplies } = trainingCost(recruit.level)
  if (profile.gold < gold || profile.supplies < supplies) throw new Error('Recursos insuficientes.')
  return {
    ...profile,
    gold: profile.gold - gold,
    supplies: profile.supplies - supplies,
    recruits: profile.recruits.map((entry) => entry.id === id ? { ...entry, level: entry.level + 1 } : entry),
  }
}

export function recruitAttributes(recruit: Recruit, relicary = newRelicary()) {
  const unit = troops[recruit.id]
  const growth = recruit.level - 1
  const gear = gearBonuses(relicary, { owner: recruit.id, level: recruit.level })
  const perLevel = balance.character.troopGrowth
  return {
    hp: unit.hp + perLevel.hp * growth + gear.hp, power: unit.power + perLevel.power * growth + gear.power, defense: unit.defense + perLevel.defense * growth + gear.defense,
    speed: unit.speed, precision: gear.precision, resistance: gear.resistance, criticalChance: gear.criticalChance, damageReduction: gear.damageReduction, speedBonus: gear.speedBonus,
  }
}
