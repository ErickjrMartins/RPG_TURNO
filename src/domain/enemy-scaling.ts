import { encounters, type EncounterId } from '../content/adventure'
import { balance } from '../content/balance'
import { bossCategory, bosses, miniBosses, type BossId } from '../content/bosses'
import { frostAmbush, zone, zones, type Region, type ZoneId } from '../content/campaign'
import type { Attributes } from '../content/classes'
import type { EnemyCategory, EnemyContent } from '../content/enemy-categories'
import { equipmentTier, tierChallengeZone } from '../content/equipment-tiers'
import { monsters, type CoreArt, type MonsterId } from '../content/monsters'
import { powerFromAttributes } from './power-weights'
import { dungeonSelection } from './dungeons'
import type { Attempt } from './profile'

type EncounterSelection = Pick<Attempt, 'encounter' | 'challenge' | 'tier' | 'teamSize' | 'difficulty' | 'frostAmbush'>
type EnemyArt = MonsterId | CoreArt | 'crawler' | 'wisp' | 'warden'
type EnemyModel = MonsterId | 'crawler' | 'wisp'
type EnemyStats = Attributes & { resistance: number; damageReduction: number }
type BossEnemyCategory = ReturnType<typeof bossCategory>

interface EnemyBase extends Attributes {
  name: string
  art: EnemyArt
}

export interface EnemyDefinition {
  id: string
  slot: number
  art: EnemyArt
  name: string
  level: number
  category: EnemyCategory
  stats: EnemyStats
  model?: EnemyModel
  boss?: BossId
  recommendedPower?: number
}

export interface EncounterScale {
  encounter: EncounterId
  region: Region
  difficulty: 'normal' | 'challenge'
  content: EnemyContent
  tier: number
  participants: number
  baseLevel: number
  level: number
  dungeon?: NonNullable<ReturnType<typeof dungeonSelection>>
  frostAmbush?: true
}

const { stationLevel, commonLevelsBelowBoss } = balance.experience.rewards
const creatures = { crawler: { name: 'Rastejante de Concreto', art: 'crawler', hp: 50, power: 14, defense: 5, speed: 6 },
  wisp: { name: 'Vulto do Véu', art: 'wisp', hp: 37, power: 14, defense: 3, speed: 9 } } as const

export function encounterScale(attempt: EncounterSelection): EncounterScale {
  const { encounter } = attempt
  const expedition = Object.hasOwn(zones, encounter)
  const region = expedition ? zone(encounter as ZoneId).region : 'fields'
  const baseLevel = encounter === 'ruins' || encounter === 'drill' ? stationLevel : bosses[encounter].level
  const tower = !!attempt.challenge && encounter === tierChallengeZone
  const dungeon = dungeonSelection(attempt)
  const tier = tower && attempt.tier !== undefined ? equipmentTier(attempt.tier) : undefined
  return {
    encounter, region, baseLevel, tier: dungeon?.route.tier.id ?? tier?.id ?? 1, difficulty: attempt.challenge && expedition ? 'challenge' : 'normal',
    content: dungeon ? 'dungeon' : encounter === 'nest' ? 'nest' : tower ? 'tower' : expedition ? 'expedition' : encounter === 'drill' ? 'training' : 'campaign',
    participants: encounter === 'nest' ? Math.min(4, Math.max(1, attempt.teamSize ?? 1)) : 1,
    level: dungeon?.level ?? tier?.minLevel ?? (tower ? Math.max(baseLevel, balance.enemies.towerLevel) : baseLevel),
    ...(dungeon ? { dungeon } : {}),
    ...(attempt.frostAmbush ? { frostAmbush: true as const } : {}),
  }
}

function scaledEnemy(base: EnemyBase, scale: EncounterScale, level: number, anchor: number, category: EnemyCategory, boss?: BossId): EnemyStats {
  const config = balance.enemies
  const factors = [config.categories[category], config.regions[scale.region], config.difficulty[scale.difficulty], config.content[scale.content]]
  if (scale.dungeon) factors.push(scale.dungeon.rules.stats)
  if (boss) factors.push(config.bossStats[boss])
  const advanced = Math.max(0, level - Math.max(anchor, config.advancedGrowth.fromLevel))
  const standard = Math.max(0, level - anchor) - advanced
  const plan = (key: 'hp' | 'power' | 'defense') => {
    const growth = config.levelGrowth[key] * (standard + advanced * config.advancedGrowth.multiplier[key])
    const budget = (base[key] + growth) * (1 + config.tierGrowth[key] * (scale.tier - 1))
      * (1 + config.party[key] * (scale.participants - 1))
    return Math.round(factors.reduce((value, factor) => value * factor[key], budget))
  }
  const profile = boss ? config.bosses[boss] : undefined
  return { hp: Math.max(1, plan('hp')), power: plan('power'), defense: plan('defense'), speed: boss ? Math.round(base.speed * config.bossStats[boss].speed) : base.speed,
    resistance: profile?.resistance ?? (category === 'elite' ? 2 : 0), damageReduction: profile?.damageReduction ?? 0 }
}

function suggestion(scale: EncounterScale, stats: EnemyStats, boss: BossId): number {
  const config = balance.enemies
  const { hp, power, defense, mechanic } = config.recommendedPower
  const baseline = Object.entries(balance.character.classes).map(([id, base]) => {
    const growth = balance.character.heroGrowth.overrides[id as keyof typeof balance.character.classes] ?? balance.character.heroGrowth.standard
    return powerFromAttributes({ maxHealth: base.hp + (scale.level - 1) * growth.hp,
      physicalAttack: id === 'mage' ? undefined : base.power + (scale.level - 1) * growth.power,
      magicAttack: id === 'mage' ? base.power + (scale.level - 1) * growth.power : undefined,
      generalDefense: base.defense + (scale.level - 1) * growth.defense,
      criticalChance: balance.combat.critical.baseChance, maxMana: balance.combat.resources.energyCap })
  }).sort((a, b) => a - b)[1]!
  const mitigation = config.bosses[boss].damageReduction
  const threat = hp * stats.hp / (1 - mitigation) / (1 + config.party.hp * (scale.participants - 1))
    + power * stats.power + defense * stats.defense + mechanic * (config.bosses[boss].mechanics
      + Number(!!scale.dungeon?.rules.guard) + Number(!!scale.dungeon?.rules.pulseEvery) + Number(!!scale.dungeon?.rules.barrier))
    + config.recommendedPower.tier * (scale.tier - 1)
  return Math.round((baseline + threat) / 10) * 10
}

function definition(base: EnemyBase, scale: EncounterScale, id: string, slot: number, category: EnemyCategory, boss?: BossId, model?: EnemyModel): EnemyDefinition {
  const shift = category === 'common' && scale.content !== 'campaign' && scale.content !== 'training' ? commonLevelsBelowBoss : 0
  const level = Math.max(1, scale.level - shift)
  const stats = scaledEnemy(base, scale, level, Math.max(1, scale.baseLevel - shift), category, boss)
  return { id, slot, name: base.name, art: base.art, category, level, stats, model, boss,
    recommendedPower: boss ? suggestion(scale, stats, boss) : undefined }
}

export function encounterBoss(scale: EncounterScale): EnemyDefinition | undefined {
  const { encounter } = scale
  if (encounter === 'ruins' || encounter === 'drill') return undefined
  if (encounter === 'gate') {
    return definition({ name: encounters.gate.boss, art: 'warden', hp: 120, power: 21, defense: 9, speed: 9 }, scale, 'warden', 1, 'boss', 'gate')
  }
  const { core } = zone(encounter)
  const category: BossEnemyCategory = bossCategory(encounter)
  return definition({ ...core.stats, name: scale.dungeon?.route.boss ?? core.name, art: core.art }, scale, 'nucleus', 1, category, encounter)
}

export function dungeonGuard(scale: EncounterScale, boss: { maxHp: number; power: number; defense: number }): EnemyDefinition {
  const { hpShare, powerShare, defenseShare } = balance.dungeons.guard
  return { id: 'dungeon-guard', slot: 4, name: 'Vigia do Ritual', art: 'wisp', category: 'elite', level: scale.level,
    stats: { hp: Math.max(1, Math.round(boss.maxHp * hpShare)), power: Math.round(boss.power * powerShare),
      defense: Math.round(boss.defense * defenseShare), speed: 10, resistance: 0, damageReduction: 0 } }
}

export function reinforcements(scale: EncounterScale): EnemyDefinition {
  return definition({ ...creatures.wisp, name: 'Vulto Invocado', hp: 33, speed: 10 }, scale, 'reinforcement', 4, 'common', undefined, 'wisp')
}

export function startingEnemies(scale: EncounterScale): EnemyDefinition[] {
  const { encounter } = scale
  if (encounter === 'ruins') return [definition(creatures.crawler, scale, 'crawler', 1, 'common', undefined, 'crawler'),
    definition(creatures.wisp, scale, 'wisp', 4, 'common', undefined, 'wisp')]
  if (encounter === 'gate') return [encounterBoss(scale)!]
  if (encounter === 'drill') return Array.from({ length: 6 }, (_, slot) => {
    const front = slot < 3
    return definition({ name: `${front ? 'Eco de Rocha' : 'Eco do Véu'} ${slot + 1}`, art: front ? 'crawler' : 'wisp',
      hp: front ? 72 : 55, power: 6, defense: 5, speed: 7 + slot }, scale, `drill-enemy-${slot}`, slot, 'common')
  })
  const stage = zone(encounter)
  const mini = encounter === 'frostpath' || encounter === 'observatory' ? miniBosses[encounter] : undefined
  const wave = scale.dungeon?.route.enemies ?? (scale.frostAmbush ? frostAmbush.openingWave : stage.monsters)
  const length = scale.dungeon?.route.enemies.length ?? (scale.frostAmbush ? frostAmbush.openingWave.length : stage.focus)
  return Array.from({ length }, (_, index) => {
    const native = wave?.[index]
    const defaultArt = index % 2 ? 'wisp' : 'crawler'
    const monster: EnemyBase = native ? (native === 'crawler' || native === 'wisp' ? creatures[native] : monsters[native]) : {
      name: `Foco de Mácula ${index + 1}`, art: defaultArt, hp: 29 + index * 8, power: 10 + index, defense: 5, speed: 6 + index,
    }
    const last = index === length - 1
    const category = last ? mini ? 'miniBoss' : 'elite' : 'common'
    const slot = last && scale.frostAmbush ? 0 : [1, 4, 0][index]!
    return definition({ ...monster, name: last && mini ? mini.name : monster.name }, scale,
      `focus-${index}`, slot, category, last ? mini?.id : undefined, native ?? defaultArt)
  })
}
