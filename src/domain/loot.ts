import { balance, type BalanceConfig } from '../content/balance'
import { bosses } from '../content/bosses'
import { regions, zone, type Region, type ZoneId } from '../content/campaign'
import { equipmentTier, tierChallengeZone } from '../content/equipment-tiers'
import { materialsOfTier } from '../content/materials'
import { lootCategories, lootCategory } from '../content/loot'
import { monsters } from '../content/monsters'
import { isRarity, rarities, rarityRank, type Rarity } from '../content/rarities'
import { recruitsRelics, relicSpec, type RelicId, type StockId } from '../content/relics'
import { challengeLevelBonus } from './experience-rewards'
import type { Attempt, Profile } from './profile'
import { isRelicId, isStock } from './relicary'

type StockRule = Omit<BalanceConfig['loot']['tables']['events']['login'][number], 'item'> & { item: StockId }
type EnemyId = keyof BalanceConfig['loot']['tables']['enemies']
export interface LootTable {
  id: string
  label: string
  level: number
  rows: readonly StockRule[]
  enemy?: EnemyId
}

export interface StockAward {
  kind: 'stock'
  item: StockId
  amount: number
  source: string
}

export interface GearAward {
  kind: 'equipment'
  item: RelicId
  rarity: Rarity
  amount: 1
  source: string
}

export type LootAward = StockAward | GearAward | { kind: 'gold' | 'xp' | 'supplies'; amount: number; source: string }

export interface LootReceipt {
  id: string
  at: number
  revision: string
  awards: LootAward[]
  protected: boolean
  context: {
    seed: number
    heroLevel: number
    challenge?: true
    tier?: number
    first?: boolean
    misses?: number
  }
}

export interface LootState {
  misses: Record<string, number>
  history: LootReceipt[]
}

const config = balance.loot
const equipment = config.equipment
const recruits = Object.keys(recruitsRelics) as (keyof typeof recruitsRelics)[]

function record(value: unknown): value is Record<string, unknown> {
  return !!value && typeof value === 'object' && !Array.isArray(value)
}

function boundedInt(value: unknown, min: number, max: number): value is number {
  return typeof value === 'number' && Number.isSafeInteger(value) && value >= min && value <= max
}

export function isLootAward(value: unknown): value is LootAward {
  if (!record(value) || typeof value.source !== 'string' || !/^[a-z0-9:-]{1,64}$/.test(value.source)
    || typeof value.amount !== 'number' || !Number.isSafeInteger(value.amount) || value.amount < 1) return false
  if (value.kind === 'stock') return isStock(value.item)
  if (value.kind === 'equipment') return value.amount === 1 && isRelicId(value.item) && isRarity(value.rarity)
    && rarityRank(value.rarity) >= rarityRank(relicSpec(value.item).rarity)
  return value.kind === 'gold' || value.kind === 'xp' || value.kind === 'supplies'
}

export function isLootState(value: unknown): value is LootState {
  if (!record(value) || !record(value.misses) || !Array.isArray(value.history) || value.history.length > 200) return false
  return Object.entries(value.misses).every(([key, amount]) => /^[a-z0-9:-]{1,64}$/.test(key) && boundedInt(amount, 1, 99))
    && value.history.every((entry) => record(entry) && typeof entry.id === 'string' && /^(battle|login)-[0-9-]+$/.test(entry.id)
      && typeof entry.at === 'number' && Number.isSafeInteger(entry.at) && entry.at >= 0 && entry.at <= 8_640_000_000_000_000
      && typeof entry.revision === 'string' && /^\d+\.\d+\.\d+$/.test(entry.revision)
      && record(entry.context) && boundedInt(entry.context.seed, 0, 0xffffffff)
      && boundedInt(entry.context.heroLevel, 1, 9999)
      && (entry.context.challenge === undefined || entry.context.challenge === true)
      && (entry.context.tier === undefined || boundedInt(entry.context.tier, 2, 9999))
      && (entry.context.first === undefined || typeof entry.context.first === 'boolean')
      && (entry.context.misses === undefined || boundedInt(entry.context.misses, 0, 99))
      && typeof entry.protected === 'boolean' && Array.isArray(entry.awards) && entry.awards.every(isLootAward))
    && new Set(value.history.map(({ id }) => id)).size === value.history.length
}

export function appendLoot(profile: Profile, receipt: Omit<LootReceipt, 'revision'>, streak?: { key: string; misses: number }): Profile {
  const current = profile.loot ?? { misses: {}, history: [] }
  if (current.history.some(({ id }) => id === receipt.id)) throw new Error('Espólio já registrado.')
  const misses = { ...current.misses }
  if (streak?.misses) misses[streak.key] = streak.misses
  else if (streak) delete misses[streak.key]
  const history = [{ ...receipt, revision: balance.revision }, ...current.history].slice(0, config.historyLimit)
  return { ...profile, loot: { misses, history } }
}

export function lootRandom(seed: number, seat: number, stream: string): number {
  let hash = 0x811c9dc5
  for (let i = 0; i < stream.length; i++) hash = Math.imul(hash ^ stream.charCodeAt(i), 0x01000193)
  let value = seed ^ hash ^ Math.imul(seat, 0x9e3779b9)
  value = Math.imul(value ^ (value >>> 16), 0x45d9f3b)
  value = Math.imul(value ^ (value >>> 16), 0x45d9f3b)
  return ((value ^ (value >>> 16)) >>> 0) / 0x100000000
}

export function stockAwards(stock: Partial<Record<StockId, number>>, source: string): StockAward[] {
  return (Object.entries(stock) as [StockId, number][]).filter(([, amount]) => amount > 0)
    .map(([item, amount]) => ({ kind: 'stock', item, amount, source }))
}

export function stockFromAwards(awards: readonly StockAward[]): Partial<Record<StockId, number>> {
  const result: Partial<Record<StockId, number>> = {}
  for (const { item, amount } of awards) result[item] = (result[item] ?? 0) + amount
  return result
}

function compatible(rule: StockRule, level: number, heroLevel: number): boolean {
  return level >= rule.minEnemy && heroLevel >= rule.minHero && rule.chance > 0
}

export function rollStock(tables: readonly LootTable[], seed: number, seat: number, heroLevel: number): StockAward[] {
  return tables.flatMap(({ id, level, rows }) => rows.flatMap((row, index) => {
    if (!compatible(row, level, heroLevel) || lootRandom(seed, seat, `${id}:${index}:hit`) >= row.chance) return []
    const amount = row.min + Math.floor(lootRandom(seed, seat, `${id}:${index}:quantity`) * (row.max - row.min + 1))
    return [{ kind: 'stock', item: row.item, amount, source: id }]
  }))
}

export function stockOdds(tables: readonly LootTable[], heroLevel: number) {
  return tables.flatMap(({ label, level, rows }) => rows.filter((row) => compatible(row, level, heroLevel))
    .map((row) => ({ ...row, source: label, category: lootCategories[lootCategory(row.item)] })))
}

export function loginLootTable(): LootTable {
  return { id: 'event:login', label: 'Login diário', level: 0, rows: config.tables.events.login }
}

export function battleLootTables(attempt: Pick<Attempt, 'encounter' | 'tier' | 'challenge'>, heroLevel: number, reinforced = false): LootTable[] {
  const tables = config.tables
  const { encounter } = attempt
  if (encounter === 'drill') return []
  if (encounter === 'ruins') {
    const level = balance.experience.rewards.stationLevel
    return [enemyTable('crawler', level, 0), enemyTable('wisp', level, 1)]
  }
  if (encounter === 'gate') {
    const level = bosses.gate.level
    return [
      { id: 'boss:gate', label: 'Custódio da Linha 7', level, rows: tables.bosses.gate },
      ...(reinforced ? [enemyTable('wisp', level, 0)] : []),
    ]
  }
  const spec = zone(encounter)
  const level = bosses[encounter].level + challengeLevelBonus(attempt, heroLevel)
  const difficulty = attempt.challenge ? 'challenge' : 'normal'
  const region: Region = spec.region
  const tier = attempt.tier ?? 1
  const materialLevel = equipmentTier(tier)?.minLevel ?? 1
  const materialTables = materialsOfTier(tier).flatMap(({ id, family }): LootTable[] => {
    const { drop } = balance.materials.families[family]
    if (tier > 1 ? encounter !== tierChallengeZone || !attempt.challenge : !drop.regions.includes(region)) return []
    if (drop.source === 'challenge' && !attempt.challenge) return []
    const label = drop.source === 'boss' ? spec.core.name
      : drop.source === 'elite' ? `${spec.name} · Elite`
        : tier > 1 || drop.source === 'challenge' ? `${spec.name} · Desafio` : regions[region]
    return [{
      id: `material:${drop.source}:${encounter}:${family}`, label, level,
      rows: [{ item: id, chance: drop.chance, min: drop.min, max: drop.max, minEnemy: materialLevel, minHero: materialLevel }],
    }]
  })
  return [
    ...Array.from({ length: spec.focus }, (_, slot) => enemyTable(
      spec.monsters?.[slot] ?? (slot % 2 ? 'wisp' : 'crawler'),
      slot === spec.focus - 1 ? level : Math.max(1, level - balance.experience.rewards.commonLevelsBelowBoss), slot)),
    { id: `boss:${encounter}`, label: spec.core.name, level, rows: tables.bosses[encounter] },
    { id: `region:${region}`, label: regions[region], level, rows: tables.regions[region] },
    { id: `dungeon:${encounter}`, label: spec.name, level, rows: tables.dungeons[encounter] },
    { id: `difficulty:${difficulty}`, label: attempt.challenge ? 'Romper Selo' : 'Normal', level, rows: tables.difficulties[difficulty] },
    { id: 'event:expedition', label: 'Evento de expedição', level, rows: tables.events.expedition },
    ...materialTables,
  ]
}

function enemyTable(id: EnemyId, level: number, slot: number): LootTable {
  const label = id === 'crawler' ? 'Rastejante de Concreto' : id === 'wisp' ? 'Vulto do Véu' : monsters[id].name
  return { id: `enemy:${id}:${slot}`, label, level, rows: config.tables.enemies[id], enemy: id }
}

export function gearStreak(zoneId: ZoneId, challenge: boolean, tier?: number): string {
  return `${zoneId}:${challenge ? 'challenge' : 'normal'}:${tier ?? 1}`
}

export function gearOdds(zoneId: ZoneId, heroLevel: number, challenge: boolean, tierId: number | undefined, misses: number) {
  const tier = tierId === undefined ? undefined : equipmentTier(tierId)
  const mode = challenge ? 'challenge' : 'normal'
  const table = tier ? equipment.tier : equipment.bosses[zoneId]?.[mode] ?? equipment[mode]
  const protectedDrop = table.chance > 0 && equipment.pityAfter > 0 && misses + 1 >= equipment.pityAfter
  return {
    chance: protectedDrop ? 1 : table.chance, baseChance: table.chance, protectedDrop,
    rarities: rarityOdds(table.maxRarity, tier?.minLevel ?? bosses[zoneId].level, heroLevel),
  }
}

function rarityOdds(ceiling: Rarity, enemyLevel: number, heroLevel: number) {
  const level = Math.min(enemyLevel, heroLevel + equipment.maxLevelAboveHero)
  const eligible = rarities.filter((rarity) => rarityRank(rarity) <= rarityRank(ceiling)
    && equipment.rarityWeights[rarity] > 0 && equipment.minEnemyLevel[rarity] <= level)
  const total = eligible.reduce((sum, rarity) => sum + equipment.rarityWeights[rarity], 0)
  return eligible.map((rarity) => ({ rarity, probability: equipment.rarityWeights[rarity] / total }))
}

function drawRarity(odds: ReturnType<typeof rarityOdds>, roll: number): Rarity {
  return odds.find(({ probability }) => (roll -= probability) < 0)?.rarity ?? odds.at(-1)!.rarity
}

export function enemyGearOdds(tables: readonly LootTable[], heroLevel: number) {
  return tables.flatMap(({ id, enemy, label, level }) => {
    const table = enemy && equipment.enemies[enemy]
    if (!table || table.chance <= 0 || level < table.minEnemy || heroLevel < table.minHero) return []
    return [{ id, label, chance: table.chance, rarities: rarityOdds(table.maxRarity, level, heroLevel) }]
  })
}

export function rollEnemyEquipment(tables: readonly LootTable[], attempt: Attempt, heroLevel: number, seat: number): GearAward[] {
  const tier = attempt.tier === undefined ? undefined : equipmentTier(attempt.tier)
  return enemyGearOdds(tables, heroLevel).flatMap(({ id, chance, rarities }) => {
    if (lootRandom(attempt.seed, seat, `${id}:gear:hit`) >= chance) return []
    const rarity = drawRarity(rarities, lootRandom(attempt.seed, seat, `${id}:gear:rarity`))
    const eligible = (tier ? [tier.weapon, tier.armor] : recruits).filter((model) => rarityRank(relicSpec(model).rarity) <= rarityRank(rarity))
    const item = eligible[Math.floor(lootRandom(attempt.seed, seat, `${id}:gear:model`) * eligible.length)]!
    return [{ kind: 'equipment', item, rarity, amount: 1, source: id }]
  })
}

export function rollEquipment(attempt: Attempt, zoneId: ZoneId, heroLevel: number, seat: number, misses: number) {
  const challenge = !!attempt.challenge
  const odds = gearOdds(zoneId, heroLevel, challenge, attempt.tier, misses)
  if (lootRandom(attempt.seed, seat, 'equipment:hit') >= odds.chance) return null
  const rarity = drawRarity(odds.rarities, lootRandom(attempt.seed, seat, 'equipment:rarity'))
  const tier = attempt.tier === undefined ? undefined : equipmentTier(attempt.tier)
  const spec = zone(zoneId)
  const allModels = challenge && bosses[zoneId].level >= equipment.fullPoolEnemyLevel
  const pool = tier ? [tier.weapon, tier.armor] : allModels ? recruits : [...new Set<RelicId>([spec.relic, 'ember-loop', 'hollow-loop'])]
  const eligible = pool.filter((id) => rarityRank(relicSpec(id).rarity) <= rarityRank(rarity))
  const prefersLocal = !tier && !allModels && eligible.includes(spec.relic)
    && lootRandom(attempt.seed, seat, 'equipment:local') < equipment.localRelicChance
  const relic = prefersLocal ? spec.relic : eligible[Math.floor(lootRandom(attempt.seed, seat, 'equipment:model') * eligible.length)]!
  return { relic, rarity, protected: odds.protectedDrop }
}
