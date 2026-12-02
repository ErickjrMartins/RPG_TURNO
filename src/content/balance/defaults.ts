import type { BalanceConfig } from './schema'

// Valores da campanha atual. Null reserva um campo para uma decisão de balanceamento.
export const balanceDefaults = {
  schemaVersion: 1,
  revision: '1.0.0',
  experience: {
    hero: { xpPerLevel: 100, maxLevel: null, xpThresholds: null },
    magePoints: { initial: 2, perLevel: 2 },
    binding: { xpPerRank: 30, maxRank: 5, xpPerVictory: 24 },
  },
  character: {
    classes: {
      warrior: { hp: 138, power: 25, defense: 12, speed: 7 },
      archer: { hp: 105, power: 28, defense: 7, speed: 13 },
      mage: { hp: 112, power: 27, defense: 5, speed: 10 },
    },
    heroGrowth: {
      standard: { hp: 8, power: 2, defense: 1 },
      overrides: { warrior: null, archer: null, mage: null },
    },
    troopGrowth: { hp: 10, power: 3, defense: 1 },
    bindingGrowth: { hp: 7, power: 2, defense: 1 },
    lineage: { pestPower: 3, voidResistance: 10 },
  },
  equipment: {
    refinementBonuses: { hpPerRank: 2, powerPerRank: 1, ranksPerDefense: 2 },
    affinity: { minGrade: 2, perOathPin: 1 },
    levelMultipliers: null,
    tierMultipliers: null,
    rarityMultipliers: null,
  },
  enhancement: {
    refine: { maxRank: 10, baseAsh: 2, ichor: 1 },
    grade: { min: 1, max: 3, curseCore: 1, firstIchor: 2, laterAwakening: 2 },
    successChance: null,
    pinSlotsAboveGrade: 1,
    transferGraft: 1,
    dismantleAsh: 2,
    mastery: { maxRank: 10, ashPerCurrentRank: 1 },
  },
  crafting: { recipes: null },
  loot: {
    zones: {
      watch: { rate: 0.15, marks: 2, materials: { ash: 9, ichor: 2, 'glyph-pest': 1, 'pin-life': 1, graft: 1 } },
      hollow: { rate: 0.20, marks: 3, materials: { ash: 12, ichor: 3, 'glyph-void': 1, 'pin-aim': 1, graft: 1 } },
      core: { rate: 0.25, marks: 4, materials: { ash: 15, ichor: 4, 'glyph-void': 1, 'pin-resist': 1, graft: 1 } },
      drowned: { rate: 0.27, marks: 5, materials: { ash: 17, ichor: 4, 'glyph-pest': 1, 'pin-resist': 1 } },
      mothvault: { rate: 0.30, marks: 6, materials: { ash: 19, ichor: 5, 'glyph-pest': 1, 'pin-aim': 1 } },
      frostpath: { rate: 0.32, marks: 7, materials: { ash: 21, ichor: 5, 'glyph-void': 1, 'pin-guard': 1 } },
      observatory: { rate: 0.35, marks: 8, materials: { ash: 24, ichor: 6, 'pin-oath': 1, awakening: 2 } },
      nest: { rate: 0.35, marks: 5, materials: { ash: 15, ichor: 4, 'pin-oath': 1, awakening: 1 } },
    },
    challengeBonus: 0.22,
    challengeMarksMultiplier: 2,
    voidShare: 0.24,
    repeatRelicChance: 0.32,
    firstClear: { ichor: 3, 'curse-core': 1 },
    fixed: {
      ruins: { ash: 12, ichor: 3, 'pin-power': 1, graft: 1 },
      gate: { ash: 18, ichor: 6, 'pin-guard': 1, 'curse-core': 1 },
    },
  },
  materials: { inventoryPileSize: 999, inventoryPileDisplayLimit: 121 },
  attributeCaps: null,
  combatPower: { legacyRelicaryWeights: { hp: 1, power: 3, defense: 2, precision: 1, resistance: 1 }, weights: null },
  enemies: { challengeDamageMultiplier: 1.35, monsterMultiplier: null, bossMultiplier: null },
  combat: {
    damage: { minimum: 1, defenseFactor: 0.55, ordinaryBase: 0.91, ordinarySpread: 0.18 },
    critical: { baseChance: 0.10, maxChance: 0.35, precisionDivisor: 500, multiplier: 1.45 },
    resources: {
      energyCap: 100, energyInitial: 20, pestGlyphEnergy: 30, energyPerRound: 5,
      maculaCap: 100, maculaInitial: 24, maculaPerAction: 24, maculaPerOath: 38,
    },
    effects: { resistancePerRound: 10, minimumEnemyRounds: 1, voidGlyphRounds: 1 },
    oath: { hpFraction: 0.10, minCost: 1, discountPerMilestone: 2, potencyBonus: 0.30, maxCorrosion: 3, corrosionDamage: 2 },
    mastery: { potencyPerRank: 0.02, potencyPerMilestone: 0.06 },
    abyss: {
      bastionDamage: 0.70, bastionDamageRankTwo: 0.64, bastionShield: 20, bastionShieldRankTwo: 30,
      hunterMark: 0.40, hunterMarkRankTwo: 0.50, circleDamage: 1.20, circleInitiativePenalty: 4,
      circlePulse: 9, circlePulseRankTwo: 12,
    },
  },
  dungeonRewards: {
    encounters: {
      ruins: { xp: 60, gold: 60, supplies: 5 }, gate: { xp: 80, gold: 85, supplies: 3 }, drill: { xp: 0, gold: 0, supplies: 0 },
      watch: { xp: 40, gold: 22, supplies: 2 }, hollow: { xp: 40, gold: 28, supplies: 2 }, core: { xp: 40, gold: 34, supplies: 3 },
      drowned: { xp: 50, gold: 38, supplies: 3 }, mothvault: { xp: 55, gold: 42, supplies: 3 }, frostpath: { xp: 60, gold: 46, supplies: 4 },
      observatory: { xp: 65, gold: 50, supplies: 4 }, nest: { xp: 60, gold: 40, supplies: 3 },
    },
    expeditionRatings: { watch: 8, hollow: 10, core: 11, drowned: 11, mothvault: 12, frostpath: 12, observatory: 13, nest: 12 },
    sweep: { energyPerDay: 5, energyPerSweep: 1, ash: 6 },
    expeditionEvent: { threads: 2, freeSpins: 1, maxFreeSpins: 99 },
  },
  economy: {
    inventory: { initialCapacity: 48, expansionSlots: 6, maxCapacity: 120, expansionCredits: 25 },
    coreExchangeMarks: 10,
    troopHiring: { sentry: { gold: 24, supplies: 2 }, bowman: { gold: 27, supplies: 2 } },
    troopTrainingPerLevel: { gold: 8, supplies: 2 },
    city: {
      maxBuildingLevel: 3,
      goldLimits: [500, 750, 1000],
      laboratory: [{ seconds: 12, capacity: 8 }, { seconds: 9, capacity: 13 }, { seconds: 6, capacity: 20 }],
      upgrades: {
        council: [{ gold: 18, supplies: 1, seconds: 12 }, { gold: 28, supplies: 2, seconds: 30 }],
        barracks: [{ gold: 14, supplies: 1, seconds: 15 }, { gold: 23, supplies: 2, seconds: 35 }],
        farm: [{ gold: 12, supplies: 1, seconds: 12 }, { gold: 20, supplies: 2, seconds: 30 }],
        treasury: [{ gold: 16, supplies: 1, seconds: 16 }, { gold: 25, supplies: 2, seconds: 36 }],
      },
    },
  },
} satisfies BalanceConfig
