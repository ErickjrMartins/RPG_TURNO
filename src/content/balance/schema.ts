import { baseStock, type BaseStockId } from '../base-materials'
import { equipmentRates, isEquipmentRate, isRarity, rarities, rarityRank, relicSetIds } from '../rarities'
import { monsterIds } from '../monsters'
import { lootCategory } from '../loot'
import { materialFamilyIds, materialRegions, materialSources } from '../material-families'
import { equipmentSetEffectLimits, equipmentSetIds, equipmentSetStats, type SetEffectId } from '../equipment-sets'
import { powerAttributeKeys } from '../power-attributes'
import { enemyCategories, enemyContentTypes, miniBossIds } from '../enemy-categories'
import { dungeonDifficulties } from '../dungeon-modes'

type Reader<Value> = (value: unknown, path: string) => Value
type Shape = Record<string, Reader<unknown>>
type Parsed<Fields extends Shape> = { readonly [Key in keyof Fields]: ReturnType<Fields[Key]> }

function invalid(path: string, reason: string): never {
  throw new Error(`BalanceConfig.${path}: ${reason}`)
}

function record(value: unknown, path: string): Record<string, unknown> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) invalid(path, 'esperava um objeto')
  const prototype = Object.getPrototypeOf(value)
  if (prototype !== Object.prototype && prototype !== null) invalid(path, 'esperava um objeto de dados')
  return value as Record<string, unknown>
}

function object<Fields extends Shape>(fields: Fields): Reader<Parsed<Fields>> {
  return (value, path) => {
    const input = record(value, path)
    for (const key of Object.keys(input)) {
      if (!Object.hasOwn(fields, key)) invalid(`${path}.${key}`, 'campo desconhecido')
    }
    return Object.freeze(Object.fromEntries(Object.entries(fields).map(([key, read]) => {
      if (!Object.hasOwn(input, key)) invalid(`${path}.${key}`, 'campo obrigatório')
      return [key, read(input[key], `${path}.${key}`)]
    }))) as Parsed<Fields>
  }
}

function table<const Key extends string, Value>(keys: readonly Key[], read: Reader<Value>): Reader<Readonly<Record<Key, Value>>> {
  return object(Object.fromEntries(keys.map((key) => [key, read]))) as Reader<Readonly<Record<Key, Value>>>
}

function numberIn(min: number, max: number, integer = false): Reader<number> {
  return (value, path) => {
    if (typeof value !== 'number' || !Number.isFinite(value) || value < min || value > max || (integer && !Number.isSafeInteger(value))) {
      invalid(path, `esperava ${integer ? 'um inteiro' : 'um número finito'} entre ${min} e ${max}`)
    }
    return value
  }
}

function nullable<Value>(read: Reader<Value>): Reader<Value | null> {
  return (value, path) => value === null ? null : read(value, path)
}

function list<Value>(read: Reader<Value>, minimumLength = 1): Reader<readonly Value[]> {
  return (value, path) => {
    if (!Array.isArray(value) || value.length < minimumLength) invalid(path, `esperava uma lista com pelo menos ${minimumLength} elemento(s)`)
    return Object.freeze(Array.from(value, (entry, index) => read(entry, `${path}.${index}`)))
  }
}

function textMatching(pattern: RegExp): Reader<string> {
  return (value, path) => {
    if (typeof value !== 'string' || !pattern.test(value)) invalid(path, 'formato inválido')
    return value
  }
}

const count = numberIn(0, Number.MAX_SAFE_INTEGER, true)
const positiveCount = numberIn(1, Number.MAX_SAFE_INTEGER, true)
const nonNegative = numberIn(0, Number.MAX_SAFE_INTEGER)
const probability = numberIn(0, 1)
const multiplier = numberIn(Number.MIN_VALUE, Number.MAX_SAFE_INTEGER)
const slug = textMatching(/^[a-z][a-z0-9-]{0,59}$/)

type MaterialAmounts = Readonly<Partial<Record<BaseStockId, number>>>
const materialAmounts: Reader<MaterialAmounts> = (value, path) =>
  Object.freeze(Object.fromEntries(Object.entries(record(value, path)).map(([id, amount]) => {
    if (!Object.hasOwn(baseStock, id)) invalid(`${path}.${id}`, 'material desconhecido')
    return [id, positiveCount(amount, `${path}.${id}`)]
  })))

const classes = ['warrior', 'archer', 'mage'] as const
const troops = ['sentry', 'bowman'] as const
const zones = ['watch', 'hollow', 'core', 'drowned', 'mothvault', 'frostpath', 'observatory', 'nest'] as const
const buildings = ['council', 'barracks', 'farm', 'treasury'] as const
const attributes = ['hp', 'power', 'defense', 'speed', 'precision', 'resistance', 'affinity'] as const
const growth = object({ hp: count, power: count, defense: count })
const money = object({ gold: count, supplies: count })
const baseAttributes = object({ hp: positiveCount, power: count, defense: count, speed: positiveCount })
const equipmentRate = object({ levelStep: probability, refineStep: probability, itemCap: probability, totalCap: probability })
const rateId = (value: unknown, path: string) => isEquipmentRate(value) ? value : invalid(path, 'atributo percentual desconhecido')
const familyName = textMatching(/^[\p{L}][\p{L}\d -]{0,39}$/u)
const boolean: Reader<boolean> = (value, path) => typeof value === 'boolean' ? value : invalid(path, 'esperava um booleano')
const rarity = (value: unknown, path: string) => isRarity(value) ? value : invalid(path, 'raridade desconhecida')
const stockItem = (value: unknown, path: string) => typeof value === 'string' && Object.hasOwn(baseStock, value)
  ? value as BaseStockId : invalid(path, 'item de espólio desconhecido')
const regionId = (value: unknown, path: string) => materialRegions.find((region) => region === value) ?? invalid(path, 'região desconhecida')
const materialSource = (value: unknown, path: string) => materialSources.find((source) => source === value) ?? invalid(path, 'fonte de material desconhecida')
const lootRows = list(object({
  item: stockItem,
  chance: probability, min: numberIn(1, 999, true), max: numberIn(1, 999, true),
  minEnemy: count, minHero: count,
}), 0)
const gearTable = object({ chance: probability, maxRarity: rarity })
const enemyIds = ['crawler', 'wisp', ...monsterIds] as const
const bossIds = ['gate', ...zones, ...miniBossIds] as const
const enemyFactors = object({ hp: numberIn(0.25, 3), power: numberIn(0.25, 3), defense: numberIn(0.25, 3) })
const enemySteps = object({ hp: numberIn(0, 0.5), power: numberIn(0, 0.5), defense: numberIn(0, 0.5) })
const preservedUpgrades = object({ strengthening: boolean, grade: boolean, gems: boolean, polishedAttribute: boolean, enchantment: boolean, attunement: boolean })
const setStat = object({
  stat: (value, path) => equipmentSetStats.find((stat) => stat === value) ?? invalid(path, 'atributo de conjunto desconhecido'),
  amount: numberIn(Number.MIN_VALUE, 30),
})
const setEffect = object({
  effect: (value, path) => typeof value === 'string' && Object.hasOwn(equipmentSetEffectLimits, value)
    ? value as SetEffectId : invalid(path, 'efeito de conjunto desconhecido'),
  amount: numberIn(Number.MIN_VALUE, 20),
})

const configReader = object({
  schemaVersion: (value: unknown, path: string): 18 => {
    if (value !== 18) invalid(path, 'schema incompatível')
    return value
  },
  revision: textMatching(/^(?:0|[1-9]\d*)\.(?:0|[1-9]\d*)\.(?:0|[1-9]\d*)$/),
  experience: object({
    hero: object({ baseXp: positiveCount, exponent: numberIn(1, 10), maxLevel: numberIn(1, 9999, true), xpThresholds: nullable(list(count)) }),
    difference: object({ zeroAt: positiveCount, penaltyPerLevel: probability, bonusAfter: count, bonusPerLevel: probability, maxBonus: probability }),
    rewards: object({
      enemyBase: table(enemyCategories, count), enemyGrowthPerLevel: nonNegative,
      stationLevel: positiveCount, commonLevelsBelowBoss: count,
      mainQuest: object({ ruins: count, gate: count }), campaign: object({ gate: count, observatory: count }),
      sideQuestFirstClear: count, dailyEvent: count, challengeBonus: probability,
      dungeons: table(zones, count), scalingChallenge: object({
        zone: (value: unknown, path: string) => {
          const zone = zones.find((entry) => entry === value)
          return zone ?? invalid(path, 'expedição desconhecida')
        },
        xpFraction: probability,
      }),
    }),
    magePoints: object({ initial: count, perLevel: count }),
    binding: object({ xpPerRank: positiveCount, maxRank: positiveCount, xpPerVictory: count }),
  }),
  character: object({
    classes: table(classes, baseAttributes),
    heroGrowth: object({ standard: growth, overrides: table(classes, nullable(growth)) }),
    troopGrowth: growth,
    bindingGrowth: growth,
    lineage: object({ pestPower: count, voidResistance: count }),
  }),
  equipment: object({
    refinementBonuses: object({ hpPerRank: count, powerPerRank: count, ranksPerDefense: positiveCount }),
    affinity: object({ minGrade: positiveCount, perOathPin: count }),
    flatScaling: object({ levelStep: probability, refineBase: numberIn(1, 1.5), maxMultiplier: numberIn(1, 10), maxItemLevel: numberIn(1, 9999, true) }),
    gradeMultipliers: list(numberIn(1, 10)),
    tiers: list(object({
      name: familyName, minLevel: positiveCount, maxLevel: positiveCount, statBudget: numberIn(1, 100),
      specialization: rateId,
    })),
    rarities: table(rarities, object({
      multiplier: numberIn(1, 10), color: textMatching(/^#[0-9a-fA-F]{6}$/), extraSockets: numberIn(0, 6, true),
      attunement: boolean, resonance: boolean,
    })),
    acquisitionLevels: table(['ruins', 'gate', ...zones, 'test', 'craft', 'evolution', 'dungeon', 'commission'] as const, positiveCount),
    percentScaling: table(equipmentRates, equipmentRate),
    attunementBonuses: table(equipmentRates, probability),
    setBonuses: table(relicSetIds, object({
      rate: rateId,
      amount: probability,
    })),
    collections: object({
      flatPerLevel: numberIn(0, 0.05), shieldRounds: numberIn(1, 3, true),
      executeAt: numberIn(0.1, 0.5), guardAt: numberIn(0.1, 0.5),
      recruitsArmor: object({ ash: positiveCount, ichor: positiveCount, credits: positiveCount }),
      sets: table(equipmentSetIds, object({ two: list(setStat), four: list(setStat), six: list(setEffect), eight: list(setEffect) })),
    }),
  }),
  enhancement: object({
    refine: object({
      maxRank: numberIn(1, 30, true), baseAsh: positiveCount, ashPerRank: count, ichor: positiveCount,
      baseCredits: positiveCount, creditsPerRank: count, successByRank: list(probability),
      pity: object({ chancePerFailure: probability, guaranteeAfter: numberIn(1, 30, true) }),
    }),
    grade: object({ min: positiveCount, max: positiveCount, curseCore: positiveCount, firstIchor: positiveCount, laterAwakening: positiveCount }),
    successChance: nullable(probability),
    pinSlotsAboveGrade: count,
    evolution: object({
      firstTier: numberIn(2, Number.MAX_SAFE_INTEGER, true), categories: object({ weapon: boolean, armor: boolean }),
      minGrade: positiveCount, minStrengthening: count, residue: positiveCount, graft: positiveCount,
      baseCredits: count, creditsPerTier: count, preserve: preservedUpgrades,
    }),
    transfer: object({ graft: positiveCount, credits: count, preserve: preservedUpgrades }),
    dismantleAsh: count,
    polish: object({ stone: positiveCount, crystal: positiveCount, fraction: numberIn(0.01, 0.25) }),
    enchant: object({ grade: positiveCount, essence: positiveCount, catalyst: positiveCount, bonuses: table(equipmentRates, probability) }),
    ascend: object({ strengthening: positiveCount, minRarity: rarity, material: positiveCount, core: positiveCount, credits: count }),
    mastery: object({ maxRank: positiveCount, ashPerCurrentRank: positiveCount }),
  }),
  crafting: object({
    recipes: nullable(list(object({ id: slug, outputId: slug, outputQuantity: positiveCount, materials: materialAmounts, credits: count, successChance: nullable(probability) }))),
    tierRecipes: object({ residue: positiveCount, ash: count, ichor: count, baseCredits: count, creditsPerTier: count }),
    fragmentRecipe: object({ fragments: positiveCount, ash: count }),
    scaling: object({
      tierBase: numberIn(1, 2),
      rarity: table(rarities, numberIn(0.1, 10)),
      category: table(['weapon', 'armor', 'accessory'] as const, numberIn(0.1, 10)),
      materials: table(['common', 'rare', 'boss'] as const, numberIn(0.1, 10)),
      budget: table(['standard', 'regional', 'fragments', 'signature'] as const, numberIn(1, 30)),
      effort: object({ normal: numberIn(1, 10), challenge: numberIn(1, 10), tierChallenge: numberIn(1, 10), tierStep: probability }),
      bossBudgetFraction: numberIn(0.1, 1),
    }),
    signature: object({ tier: positiveCount, rarity, blueprint: stockItem, credits: count,
      materials: object({ ore: positiveCount, essence: positiveCount, soul: positiveCount, 'monster-core': positiveCount, 'boss-core': positiveCount }) }),
  }),
  loot: object({
    zones: table(zones, object({ rate: probability, marks: count, materials: materialAmounts })),
    challengeBonus: probability,
    challengeMarksMultiplier: positiveCount,
    voidShare: probability,
    tierResiduePerClear: positiveCount,
    equipment: object({
      rarityWeights: table(rarities, numberIn(0, 10_000, true)), minEnemyLevel: table(rarities, positiveCount),
      normal: gearTable, challenge: gearTable, tier: gearTable,
      bosses: table(zones, nullable(object({ normal: nullable(gearTable), challenge: nullable(gearTable) }))),
      enemies: table(enemyIds, nullable(object({ chance: probability, maxRarity: rarity, minEnemy: positiveCount, minHero: positiveCount }))),
      pityAfter: numberIn(0, 99, true), maxLevelAboveHero: count,
      localRelicChance: probability, fullPoolEnemyLevel: positiveCount,
    }),
    tables: object({
      enemies: table(enemyIds, lootRows),
      bosses: table(bossIds, lootRows),
      regions: table(['fields', 'marsh', 'ridge'] as const, lootRows),
      dungeons: table(zones, lootRows),
      difficulties: table(['normal', 'challenge'] as const, lootRows),
      events: table(['login', 'expedition'] as const, lootRows),
    }),
    historyLimit: numberIn(1, 200, true),
    firstClear: object({ ichor: count, 'curse-core': count }),
    fixed: table(['ruins', 'gate'] as const, materialAmounts),
  }),
  materials: object({
    inventoryPileSize: positiveCount, inventoryPileDisplayLimit: positiveCount,
    oreNames: list(familyName),
    salePerTier: numberIn(0, 100, true),
    tiersPerRarity: positiveCount,
    residueInput: positiveCount,
    regionalGear: object({
      weapon: object({ ore: positiveCount, crystal: positiveCount, catalyst: positiveCount }),
      armor: object({ leather: positiveCount, fabric: positiveCount, catalyst: positiveCount }),
    }),
    families: table(materialFamilyIds, object({
      rarity, price: numberIn(1, 100, true), refineUnits: numberIn(2, 999, true),
      drop: object({ regions: list(regionId), source: materialSource, chance: probability,
        min: numberIn(1, 999, true), max: numberIn(1, 999, true) }),
      recycle: object({ output: stockItem, input: positiveCount, quantity: positiveCount }),
    })),
  }),
  attributeCaps: nullable(table(attributes, nullable(count))),
  combatPower: object({
    weights: table(powerAttributeKeys, numberIn(0, 10_000)),
    benchmark: object({
      rounds: numberIn(1, 10, true), juraShare: probability, executeShare: probability, shieldShare: probability, abyssShare: probability,
      attackPerSkillDamage: probability, supportPerHealth: numberIn(0, 10), resource: numberIn(0, 10), hostileEffectPerRound: numberIn(0, 100),
    }),
  }),
  enemies: object({
    towerLevel: numberIn(1, 9999, true),
    levelGrowth: object({ hp: numberIn(0, 200, true), power: numberIn(0, 30, true), defense: numberIn(0, 30, true) }),
    advancedGrowth: object({ fromLevel: numberIn(1, 9999, true), multiplier: object({ hp: probability, power: probability, defense: probability }) }),
    tierGrowth: enemySteps,
    categories: table(enemyCategories, enemyFactors),
    regions: table(materialRegions, enemyFactors),
    difficulty: table(['normal', 'challenge'] as const, enemyFactors),
    content: table(enemyContentTypes, enemyFactors),
    party: enemySteps,
    recommendedPower: object({ hp: numberIn(0, 100), power: numberIn(0, 100), defense: numberIn(0, 100),
      mechanic: numberIn(0, 1000), tier: numberIn(0, 10_000) }),
    bosses: table(bossIds, object({ resistance: numberIn(0, 50, true), damageReduction: numberIn(0, 0.25), mechanics: numberIn(1, 5, true) })),
    bossStats: table(bossIds, object({ hp: numberIn(0.25, 4), power: numberIn(0.25, 4), defense: numberIn(0.25, 4), speed: numberIn(0.25, 4) })),
  }),
  combat: object({
    damage: object({ minimum: positiveCount, defenseFactor: nonNegative, ordinaryBase: multiplier, ordinarySpread: nonNegative, maxDamageReduction: probability }),
    critical: object({ baseChance: probability, maxChance: probability, precisionDivisor: positiveCount, multiplier }),
    resources: object({
      energyCap: positiveCount, energyInitial: count, pestGlyphEnergy: count, energyPerRound: count,
      maculaCap: positiveCount, maculaInitial: count, maculaPerAction: count, maculaPerOath: count,
    }),
    effects: object({ resistancePerRound: positiveCount, minimumEnemyRounds: positiveCount, voidGlyphRounds: count }),
    oath: object({ hpFraction: probability, minCost: positiveCount, discountPerMilestone: count, potencyBonus: nonNegative, maxCorrosion: positiveCount, corrosionDamage: count }),
    mastery: object({ potencyPerRank: nonNegative, potencyPerMilestone: nonNegative }),
    abyss: object({
      bastionDamage: multiplier, bastionDamageRankTwo: multiplier, bastionShield: count, bastionShieldRankTwo: count,
      hunterMark: nonNegative, hunterMarkRankTwo: nonNegative, circleDamage: multiplier, circleInitiativePenalty: count,
      circlePulse: count, circlePulseRankTwo: count,
    }),
  }),
  dungeonRewards: object({
    encounters: table(['ruins', 'gate', 'drill', ...zones] as const, object({ gold: count, supplies: count })),
    expeditionRatings: table(zones, positiveCount),
    sweep: object({ energyPerDay: positiveCount, energyPerSweep: positiveCount, ash: count }),
    expeditionEvent: object({ threads: count, freeSpins: count, maxFreeSpins: positiveCount }),
  }),
  dungeons: object({
    routes: list(object({
      zone: (value, path) => zones.find((zone) => zone !== 'nest' && zone === value) as Exclude<typeof zones[number], 'nest'> | undefined
        ?? invalid(path, 'mapa de masmorra desconhecido'),
      name: familyName, boss: familyName, material: familyName, drop: stockItem,
      enemies: list((value, path) => enemyIds.find((enemy) => enemy === value) ?? invalid(path, 'inimigo desconhecido'), 2),
    })),
    recruitLevel: numberIn(1, 9, true), baseGold: numberIn(1, 1000, true), goldPerTier: numberIn(0, 100, true), exchangeCost: positiveCount,
    guard: object({ hpShare: numberIn(0.01, 0.5), powerShare: numberIn(0.01, 1), defenseShare: numberIn(0.01, 1) }),
    difficulties: table(dungeonDifficulties, object({
      levelOffset: numberIn(0, 100, true), stats: enemyFactors, rewardScale: numberIn(1, 5), xpShare: numberIn(0.01, 0.55),
      seals: numberIn(1, 20, true), firstSeals: numberIn(1, 20, true), residue: numberIn(1, 20, true), supplies: numberIn(0, 20, true),
      gearChance: probability, dropChance: probability, dropAmount: numberIn(1, 20, true), minRarity: rarity, maxRarity: rarity,
      guard: boolean, pulseEvery: numberIn(0, 12, true), pulseHp: numberIn(0, 0.25), barrier: boolean,
    })),
  }),
  progression: object({
    activeMinutes: table(['firstUpgrade', 'starterGear', 'rareGear', 'epicGear', 'legendaryGear'] as const, object({ min: positiveCount, max: positiveCount })),
    advancedTier: numberIn(2, 100, true), advancedXpFactor: numberIn(0.1, 1), firstClearXpShare: probability,
    commissions: object({ starterCost: positiveCount, accessoryFactor: numberIn(0.1, 1), advancedTierStep: numberIn(0, 0.5),
      modes: table(dungeonDifficulties, object({ rarity, cost: numberIn(1, 10000, true) })),
    }),
  }),
  economy: object({
    repeatCreditsPerDay: positiveCount, merchantCreditsPerDay: positiveCount, loginCredits: count, simulatedCashPerCycle: positiveCount,
    resaleFraction: numberIn(0.01, 0.95),
    workshopFees: object({ refineMaterial: count, convertMaterial: count, concentrateResidue: count, polish: count, enchant: count }),
    inventory: object({ initialCapacity: positiveCount, expansionSlots: positiveCount, maxCapacity: positiveCount, expansionCredits: positiveCount }),
    coreExchangeMarks: positiveCount,
    troopHiring: table(troops, money),
    troopTrainingPerLevel: money,
    city: object({
      maxBuildingLevel: positiveCount,
      goldLimits: list(positiveCount),
      laboratory: list(object({ seconds: positiveCount, capacity: positiveCount })),
      upgrades: table(buildings, list(object({ gold: count, supplies: count, seconds: positiveCount }), 0)),
    }),
  }),
})

export type BalanceConfig = ReturnType<typeof configReader>

export function parseBalanceConfig(value: unknown): BalanceConfig {
  const config = configReader(value, 'config')
  const { routes, difficulties, baseGold, goldPerTier } = config.dungeons
  const { activeMinutes, advancedTier, commissions, firstClearXpShare } = config.progression
  const milestones = Object.values(activeMinutes)
  if (milestones.some(({ min, max }, index) => min > max || (index > 0 && min < milestones[index - 1]!.min))) {
    invalid('progression.activeMinutes', 'faixas de tempo inválidas')
  }
  if (advancedTier > routes.length || commissions.starterCost > commissions.modes.normal.cost
    || rarityRank(commissions.modes.normal.rarity) < rarityRank('Incomum')) {
    invalid('progression', 'revise o tier avançado e o custo de entrada')
  }
  for (const [index, mode] of dungeonDifficulties.entries()) {
    const offer = commissions.modes[mode]
    const previous = index > 0 ? commissions.modes[dungeonDifficulties[index - 1]!] : undefined
    if (rarityRank(offer.rarity) < rarityRank(difficulties[mode].minRarity) || rarityRank(offer.rarity) > rarityRank(difficulties[mode].maxRarity)
      || (previous && (offer.cost <= previous.cost || rarityRank(offer.rarity) <= rarityRank(previous.rarity)))
      || difficulties[mode].xpShare + firstClearXpShare > 1) invalid('progression', 'custos, raridades e XP precisam acompanhar a dificuldade')
  }
  if (routes.length > config.equipment.tiers.length || routes.some(({ enemies }) => enemies.length > 3)
      || new Set(routes.map(({ name }) => name)).size !== routes.length || new Set(routes.map(({ material }) => material)).size !== routes.length) {
    invalid('dungeons.routes', 'confira tiers, nomes, materiais e tamanho da onda')
  }
  for (const [index, id] of dungeonDifficulties.entries()) {
    const mode = difficulties[id]
    const previous = index ? difficulties[dungeonDifficulties[index - 1]!] : undefined
    if (rarityRank(mode.minRarity) > rarityRank(mode.maxRarity) || !!mode.pulseEvery !== !!mode.pulseHp
        || (baseGold + (routes.length - 1) * goldPerTier) * mode.rewardScale > Math.max(...config.economy.city.goldLimits)
        || (previous && (mode.levelOffset < previous.levelOffset || mode.rewardScale < previous.rewardScale || mode.seals <= previous.seals
          || mode.firstSeals < previous.firstSeals || mode.residue < previous.residue || mode.dropChance < previous.dropChance
          || mode.dropAmount < previous.dropAmount || mode.xpShare < previous.xpShare || mode.gearChance <= previous.gearChance
          || rarityRank(mode.maxRarity) < rarityRank(previous.maxRarity) || rarityRank(mode.minRarity) < rarityRank(previous.minRarity)))) {
      invalid(`dungeons.difficulties.${id}`, 'confira progressão de recompensas e limites do modo')
    }
  }
  const { hero } = config.experience
  const thresholds = hero.xpThresholds
  if (thresholds) {
    if (thresholds[0] !== 0 || thresholds.some((xp, index) => index > 0 && xp <= thresholds[index - 1]!)) {
      invalid('experience.hero.xpThresholds', 'os limiares devem começar em zero e crescer')
    }
    if (thresholds.length !== hero.maxLevel) {
      invalid('experience.hero.maxLevel', 'deve corresponder à quantidade de limiares')
    }
  } else if (!Number.isSafeInteger(Array.from({ length: hero.maxLevel - 1 }, (_, index) =>
    Math.floor(hero.baseXp * (index + 1) ** hero.exponent)).reduce((total, xp) => total + xp, 0))) {
    invalid('experience.hero', 'o total de XP supera a precisão do armazenamento')
  }
  const { grade } = config.enhancement
  if (grade.min > grade.max || config.equipment.affinity.minGrade > grade.max) invalid('enhancement.grade', 'intervalo de graus incompatível')
  const equipment = config.equipment
  const { enchant, ascend, refine, evolution, transfer } = config.enhancement
  const goldLimit = Math.max(...config.economy.city.goldLimits)
  if (equipment.collections.recruitsArmor.credits > goldLimit) invalid('equipment.collections.recruitsArmor', 'custo acima da tesouraria')
  for (const [id, milestones] of Object.entries(equipment.collections.sets)) {
    for (const stats of [milestones.two, milestones.four]) {
      if (new Set(stats.map(({ stat }) => stat)).size !== stats.length || stats.some(({ stat, amount }) =>
        isEquipmentRate(stat) ? amount > equipment.percentScaling[stat].totalCap : !Number.isSafeInteger(amount))) {
        invalid(`equipment.collections.sets.${id}`, 'atributo duplicado ou acima do limite')
      }
    }
    const effects = [...milestones.six, ...milestones.eight]
    if (new Set(effects.map(({ effect }) => effect)).size !== effects.length || effects.some(({ effect, amount }) =>
      amount > equipmentSetEffectLimits[effect] || (equipmentSetEffectLimits[effect] >= 1 && !Number.isSafeInteger(amount)))) {
      invalid(`equipment.collections.sets.${id}`, 'efeito duplicado ou fora dos limites')
    }
  }
  if (evolution.firstTier >= equipment.tiers.length || evolution.minGrade < grade.min || evolution.minGrade > grade.max
    || evolution.minStrengthening > refine.maxRank || evolution.baseCredits + evolution.creditsPerTier * (equipment.tiers.length - 1) > goldLimit) {
    invalid('enhancement.evolution', 'tier, requisitos ou custo fora dos limites')
  }
  if (transfer.credits > goldLimit || !Object.values(transfer.preserve).some(Boolean)) {
    invalid('enhancement.transfer', 'configure pelo menos uma melhoria e um custo compatível com a tesouraria')
  }
  if (refine.successByRank.length !== refine.maxRank
    || refine.successByRank.some((chance, index, chances) => !chance || (index > 0 && chance > chances[index - 1]!))) {
    invalid('enhancement.refine.successByRank', 'informe chances positivas e não crescentes para todos os graus de fortalecimento')
  }
  if (!Number.isSafeInteger(refine.baseAsh + refine.ashPerRank * (refine.maxRank - 1))
    || refine.baseCredits + refine.creditsPerRank * (refine.maxRank - 1) > goldLimit) {
    invalid('enhancement.refine', 'custos fora dos limites do estoque ou da tesouraria')
  }
  if (enchant.grade < grade.min || enchant.grade > grade.max || ascend.strengthening > config.enhancement.refine.maxRank
    || ascend.minRarity === 'Divino' || equipmentRates.some((rate) => enchant.bonuses[rate] > equipment.percentScaling[rate].itemCap)) {
    invalid('enhancement', 'requisitos de encantamento ou ascensão fora dos limites')
  }
  if (rarities.some((rarity, index) => index > 0 && equipment.rarities[rarity].multiplier < equipment.rarities[rarities[index - 1]!].multiplier)) {
    invalid('equipment.rarities', 'multiplicadores devem crescer com a raridade')
  }
  const drops = config.loot.equipment
  if (Object.values(drops.rarityWeights).reduce((total, weight) => total + weight, 0) !== 10_000
    || !drops.rarityWeights.Comum || drops.minEnemyLevel.Comum !== 1
    || rarities.some((rarity, index) => index > 0 && drops.minEnemyLevel[rarity] < drops.minEnemyLevel[rarities[index - 1]!])) {
    invalid('loot.equipment', 'os pesos devem somar 10.000 e os níveis mínimos devem crescer a partir de Comum no nível 1')
  }
  for (const [scope, tables] of Object.entries(config.loot.tables)) {
    for (const [id, rows] of Object.entries(tables)) {
      const rules: readonly ReturnType<typeof lootRows>[number][] = rows
      if (rules.some((row) => row.min > row.max)) {
        invalid(`loot.tables.${scope}.${id}`, 'quantidade mínima acima da máxima')
      }
      if (scope !== 'bosses' && rules.some(({ item }) => lootCategory(item) === 'boss')) {
        invalid(`loot.tables.${scope}.${id}`, 'troféus exclusivos exigem uma tabela de chefe')
      }
    }
  }
  if (equipmentRates.some((rate) => equipment.attunementBonuses[rate] > equipment.percentScaling[rate].itemCap)
    || Object.values(equipment.setBonuses).some(({ rate, amount }) => amount > equipment.percentScaling[rate].totalCap)) {
    invalid('equipment', 'bônus de sintonia ou conjunto acima dos tetos')
  }
  if (equipment.gradeMultipliers.length !== grade.max - grade.min + 1
      || equipment.gradeMultipliers.some((value, index) => index > 0 && value < equipment.gradeMultipliers[index - 1]!)) {
    invalid('equipment.gradeMultipliers', 'os multiplicadores devem cobrir todos os graus e ser crescentes')
  }
  const tiers = equipment.tiers
  const scaling = config.crafting.scaling
  if (scaling.materials.common < scaling.materials.rare || scaling.materials.rare < scaling.materials.boss
    || rarities.some((rarity, index) => index > 0 && scaling.rarity[rarity] < scaling.rarity[rarities[index - 1]!])) {
    invalid('crafting.scaling', 'os multiplicadores devem acompanhar a raridade da peça e a disponibilidade dos ingredientes')
  }
  const signature = config.crafting.signature
  if (signature.tier < 2 || !tiers[signature.tier - 1] || lootCategory(signature.blueprint) !== 'recipe'
    || signature.blueprint === 'watch-blueprint'
    || signature.credits > Math.max(...config.economy.city.goldLimits)) {
    invalid('crafting.signature', 'tier, projeto ou custo incompatível com a campanha')
  }
  if (tiers.some((tier, index) => {
    const previous = tiers[index - 1]
    return tier.minLevel !== (previous ? previous.maxLevel + 1 : 1) || tier.maxLevel < tier.minLevel
      || tier.maxLevel > equipment.flatScaling.maxItemLevel || !!previous && tier.statBudget <= previous.statBudget
  })) {
    invalid('equipment.tiers', 'as faixas devem ser contínuas desde o nível 1 e seu orçamento deve crescer')
  }
  for (const [id, { price, refineUnits, drop }] of Object.entries(config.materials.families)) {
    if (drop.min > drop.max || drop.chance === 0 || new Set(drop.regions).size !== drop.regions.length) {
      invalid(`materials.families.${id}.drop`, 'cada família exige uma fonte, uma chance positiva e um intervalo válido')
    }
    if (price * refineUnits < price + config.materials.salePerTier) {
      invalid(`materials.families.${id}`, 'refinar e vender não pode multiplicar créditos')
    }
  }
  if (Object.values(equipment.acquisitionLevels).some((level) => level > equipment.flatScaling.maxItemLevel)) {
    invalid('equipment.acquisitionLevels', 'a origem supera o nível máximo da peça')
  }
  if (Object.values(equipment.percentScaling).some(({ itemCap, totalCap }) => itemCap > totalCap)
      || equipment.percentScaling.damageReduction.totalCap > config.combat.damage.maxDamageReduction) {
    invalid('equipment.percentScaling', 'os tetos da peça, do equipamento e do combate são incompatíveis')
  }
  if (config.combat.critical.baseChance > config.combat.critical.maxChance) invalid('combat.critical', 'a chance base excede o teto')
  const resources = config.combat.resources
  if (resources.energyInitial > resources.energyCap || resources.pestGlyphEnergy > resources.energyCap || resources.maculaInitial > resources.maculaCap) {
    invalid('combat.resources', 'o recurso inicial excede o teto')
  }
  if (config.dungeonRewards.sweep.energyPerSweep > config.dungeonRewards.sweep.energyPerDay) invalid('dungeonRewards.sweep', 'a varredura excede a energia diária')
  const inventory = config.economy.inventory
  if (inventory.initialCapacity > inventory.maxCapacity || (inventory.maxCapacity - inventory.initialCapacity) % inventory.expansionSlots !== 0) {
    invalid('economy.inventory', 'a expansão deve alcançar a capacidade máxima')
  }
  const city = config.economy.city
  if (city.goldLimits.length !== city.maxBuildingLevel || city.laboratory.length !== city.maxBuildingLevel
      || Object.values(city.upgrades).some((upgrades) => upgrades.length !== city.maxBuildingLevel - 1)) {
    invalid('economy.city', 'as tabelas devem cobrir os níveis da cidade')
  }
  const { workshopFees, loginCredits, repeatCreditsPerDay, merchantCreditsPerDay } = config.economy
  if (Math.max(loginCredits, repeatCreditsPerDay, merchantCreditsPerDay, ...Object.values(workshopFees)) > city.goldLimits[0]!) {
    invalid('economy', 'limites de entrada e taxas precisam caber na tesouraria inicial')
  }
  const recipes = config.crafting.recipes
  if (recipes && new Set(recipes.map(({ id }) => id)).size !== recipes.length) invalid('crafting.recipes', 'identificadores repetidos')
  return config
}
