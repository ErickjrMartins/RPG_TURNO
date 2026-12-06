import { balance, type BalanceConfig } from '../content/balance'
import { bosses } from '../content/bosses'
import { regions, zone, type ZoneId } from '../content/campaign'
import { equipmentTier, tierChallengeZone, tierExtraPieces } from '../content/equipment-tiers'
import { isDungeonDifficulty, type DungeonDifficulty } from '../content/dungeon-modes'
import { dungeonRoute } from '../content/dungeons'
import { materialsOfTier } from '../content/materials'
import { lootCategories, lootCategory } from '../content/loot'
import { monsters } from '../content/monsters'
import { isRarity, rarities, rarityRank, type Rarity } from '../content/rarities'
import { recruitsRelics, relicSpec, type RelicId, type StockId } from '../content/relics'
import { encounterBoss, encounterScale, reinforcements, startingEnemies, type EnemyDefinition } from './enemy-scaling'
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
    difficulty?: DungeonDifficulty
  }
}

export interface LootState {
  misses: Record<string, number>
  history: LootReceipt[]
}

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
    && value.history.every((entry) => record(entry) && typeof entry.id === 'string' && /^(?:(?:battle|login)-[0-9-]+|coop-[a-f0-9-]{36})$/.test(entry.id)
      && typeof entry.at === 'number' && Number.isSafeInteger(entry.at) && entry.at >= 0 && entry.at <= 8_640_000_000_000_000
      && typeof entry.revision === 'string' && /^\d+\.\d+\.\d+$/.test(entry.revision)
      && record(entry.context) && boundedInt(entry.context.seed, 0, 0xffffffff)
      && boundedInt(entry.context.heroLevel, 1, 9999)
      && (entry.context.challenge === undefined || entry.context.challenge === true)
      && (entry.context.difficulty === undefined
        ? entry.context.tier === undefined || boundedInt(entry.context.tier, 2, 9999)
        : isDungeonDifficulty(entry.context.difficulty) && boundedInt(entry.context.tier, 1, 9999) && !!dungeonRoute(entry.context.tier))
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
  const history = [{ ...receipt, revision: balance.revision }, ...current.history].slice(0, balance.loot.historyLimit)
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
  return { id: 'event:login', label: 'Login diário', level: 0, rows: balance.loot.tables.events.login }
}

export function battleLootTables(attempt: Parameters<typeof encounterScale>[0], reinforced = false): LootTable[] {
  const tables = balance.loot.tables
  const { encounter } = attempt
  if (encounter === 'drill') return []
  const scale = encounterScale(attempt)
  const firstWave = startingEnemies(scale).map(enemyTable)
  if (scale.dungeon) {
    const { route, rules, difficulty, level } = scale.dungeon
    return [...firstWave, enemyTable(encounterBoss(scale)!, 0), {
      id: `dungeon:${route.tier.id}:${difficulty}`, label: route.name, level,
      rows: [{ item: route.drop, chance: rules.dropChance, min: 1, max: rules.dropAmount, minEnemy: 1, minHero: 1 }],
    }]
  }
  if (encounter === 'ruins') return firstWave
  if (encounter === 'gate') {
    return reinforced ? [...firstWave, enemyTable(reinforcements(scale), 0)] : firstWave
  }
  const spec = zone(encounter)
  const { level, difficulty, region, tier } = scale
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
    ...firstWave,
    enemyTable(encounterBoss(scale)!, 0),
    { id: `region:${region}`, label: regions[region], level, rows: tables.regions[region] },
    { id: `dungeon:${encounter}`, label: spec.name, level, rows: tables.dungeons[encounter] },
    { id: `difficulty:${difficulty}`, label: attempt.challenge ? 'Romper Selo' : 'Normal', level, rows: tables.difficulties[difficulty] },
    { id: 'event:expedition', label: 'Evento de expedição', level, rows: tables.events.expedition },
    ...materialTables,
  ]
}

function enemyTable({ boss, model, level, name }: EnemyDefinition, slot: number): LootTable {
  if (boss) return { id: `boss:${boss}`, label: name, level, rows: balance.loot.tables.bosses[boss] }
  const id = model!
  const label = id === 'crawler' ? 'Rastejante de Concreto' : id === 'wisp' ? 'Vulto do Véu' : monsters[id].name
  return { id: `enemy:${id}:${slot}`, label, level, rows: balance.loot.tables.enemies[id], enemy: id }
}

export function gearStreak(zoneId: ZoneId, challenge: boolean, tier?: number): string {
  return `${zoneId}:${challenge ? 'challenge' : 'normal'}:${tier ?? 1}`
}

export function gearOdds(zoneId: ZoneId, heroLevel: number, challenge: boolean, tierId: number | undefined, misses: number) {
  const tier = tierId === undefined ? undefined : equipmentTier(tierId)
  const { equipment } = balance.loot
  const mode = challenge ? 'challenge' : 'normal'
  const table = tier ? equipment.tier : equipment.bosses[zoneId]?.[mode] ?? equipment[mode]
  const protectedDrop = table.chance > 0 && equipment.pityAfter > 0 && misses + 1 >= equipment.pityAfter
  return {
    chance: protectedDrop ? 1 : table.chance, baseChance: table.chance, protectedDrop,
    rarities: rarityOdds(table.maxRarity, encounterScale({ encounter: zoneId, challenge: challenge ? true : undefined, tier: tierId }).level, heroLevel),
  }
}

function rarityOdds(ceiling: Rarity, enemyLevel: number, heroLevel: number, minimum?: Rarity) {
  const { equipment } = balance.loot
  const level = Math.min(enemyLevel, heroLevel + equipment.maxLevelAboveHero)
  const allowed = rarities.filter((rarity) => rarityRank(rarity) <= rarityRank(ceiling)
    && equipment.rarityWeights[rarity] > 0 && equipment.minEnemyLevel[rarity] <= level)
  const preferred = minimum ? allowed.filter((rarity) => rarityRank(rarity) >= rarityRank(minimum)) : allowed
  const eligible = preferred.length ? preferred : allowed
  const total = eligible.reduce((sum, rarity) => sum + equipment.rarityWeights[rarity], 0)
  return eligible.map((rarity) => ({ rarity, probability: equipment.rarityWeights[rarity] / total }))
}

type DungeonLoot = NonNullable<ReturnType<typeof encounterScale>['dungeon']>

export function dungeonGearOdds(dungeon: DungeonLoot, heroLevel: number, misses: number) {
  const { equipment } = balance.loot
  const { gearChance, minRarity, maxRarity } = dungeon.rules
  const protectedDrop = gearChance > 0 && equipment.pityAfter > 0 && misses + 1 >= equipment.pityAfter
  return { chance: protectedDrop ? 1 : gearChance, protectedDrop,
    rarities: rarityOdds(maxRarity, dungeon.level, heroLevel, minRarity) }
}

function dungeonItemPool(tier: DungeonLoot['route']['tier'], rarity: Rarity): RelicId[] {
  const models: RelicId[] = [...(tier.id === 1 ? recruits : [tier.weapon, tier.armor]), ...tierExtraPieces(tier.id).map(({ id }) => id)]
  return models.filter((item) => rarityRank(relicSpec(item).rarity) <= rarityRank(rarity))
}

export function dungeonItemChance(dungeon: DungeonLoot, odds: ReturnType<typeof dungeonGearOdds>, item: RelicId, minimum: Rarity): number {
  const share = odds.rarities.reduce((total, { rarity, probability }) => {
    if (rarityRank(rarity) < rarityRank(minimum)) return total
    const pool = dungeonItemPool(dungeon.route.tier, rarity)
    return total + (pool.includes(item) ? probability / pool.length : 0)
  }, 0)
  return odds.chance * share
}

export function rollDungeonEquipment(dungeon: DungeonLoot, seed: number, heroLevel: number, misses: number): GearAward | undefined {
  const odds = dungeonGearOdds(dungeon, heroLevel, misses)
  const { tier } = dungeon.route
  const source = `dungeon:${tier.id}:${dungeon.difficulty}`
  if (lootRandom(seed, 1, `${source}:gear`) >= odds.chance) return undefined
  const rarity = drawRarity(odds.rarities, lootRandom(seed, 1, `${source}:rarity`))
  const pool = dungeonItemPool(tier, rarity)
  return { kind: 'equipment', item: pool[Math.floor(lootRandom(seed, 1, `${source}:model`) * pool.length)]!, amount: 1, rarity, source }
}

function drawRarity(odds: ReturnType<typeof rarityOdds>, roll: number): Rarity {
  return odds.find(({ probability }) => (roll -= probability) < 0)?.rarity ?? odds.at(-1)!.rarity
}

export function enemyGearOdds(tables: readonly LootTable[], heroLevel: number) {
  return tables.flatMap(({ id, enemy, label, level }) => {
    const table = enemy && balance.loot.equipment.enemies[enemy]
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
  const { equipment } = balance.loot
  const allModels = challenge && bosses[zoneId].level >= equipment.fullPoolEnemyLevel
  const pool = tier ? [tier.weapon, tier.armor] : allModels ? recruits : [...new Set<RelicId>([spec.relic, 'ember-loop', 'hollow-loop'])]
  const eligible = pool.filter((id) => rarityRank(relicSpec(id).rarity) <= rarityRank(rarity))
  const prefersLocal = !tier && !allModels && eligible.includes(spec.relic)
    && lootRandom(attempt.seed, seat, 'equipment:local') < equipment.localRelicChance
  const relic = prefersLocal ? spec.relic : eligible[Math.floor(lootRandom(attempt.seed, seat, 'equipment:model') * eligible.length)]!
  return { relic, rarity, protected: odds.protectedDrop }
}
