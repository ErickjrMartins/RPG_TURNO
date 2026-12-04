import { bundledBalance } from './runtime'
import { parseBalanceConfig } from './schema'

export const studioSections = [
  { title: 'Experiência e atributos', paths: ['experience.hero.baseXp', 'experience.hero.exponent', 'experience.hero.xpThresholds', 'experience.difference', 'character.classes', 'character.heroGrowth'] },
  { title: 'Equipamentos e raridades', paths: ['equipment.rarities.*.multiplier', 'equipment.rarities.*.color', 'equipment.flatScaling.levelStep', 'equipment.flatScaling.refineBase', 'equipment.flatScaling.maxMultiplier'] },
  { title: 'Chances e tabelas de saque', paths: ['loot.equipment', 'loot.tables'] },
  { title: 'Materiais e fabricação', paths: ['materials.families', 'materials.regionalGear', 'materials.salePerTier', 'crafting.recipes', 'crafting.scaling', 'crafting.tierRecipes', 'crafting.fragmentRecipe', 'crafting.signature.materials', 'crafting.signature.credits', 'equipment.collections.recruitsArmor'] },
  { title: 'Fortalecimento', paths: ['enhancement.refine.baseAsh', 'enhancement.refine.ashPerRank', 'enhancement.refine.ichor', 'enhancement.refine.baseCredits', 'enhancement.refine.creditsPerRank', 'enhancement.refine.successByRank', 'enhancement.refine.pity'] },
  { title: 'Chefes e poder recomendado', paths: ['enemies.bossStats', 'enemies.bosses', 'enemies.recommendedPower', 'enemies.categories', 'enemies.levelGrowth', 'enemies.advancedGrowth'] },
  { title: 'Masmorras e economia', paths: ['dungeons.difficulties', 'dungeons.guard', 'dungeons.baseGold', 'dungeons.goldPerTier', 'dungeonRewards.encounters', 'progression.commissions.modes.*.cost', 'economy.repeatCreditsPerDay', 'economy.merchantCreditsPerDay', 'economy.loginCredits', 'economy.workshopFees'] },
] as const

type JsonRecord = Record<string, unknown>

function expand(value: unknown, pattern: string[], path: string[] = []): string[] {
  const [key, ...remaining] = pattern
  if (!key) return [path.join('.')]
  const entry = value as JsonRecord
  return (key === '*' ? Object.keys(entry) : [key]).flatMap((part) => expand(entry[part], remaining, [...path, part]))
}

export const studioFields = studioSections.map(({ title, paths }) => ({ title, paths: paths.flatMap((path) => expand(bundledBalance, path.split('.'))) }))

export function readField(config: unknown, path: string): unknown {
  return path.split('.').reduce<unknown>((value, key) => (value as JsonRecord)[key], config)
}

export function writeField(config: unknown, path: string, value: unknown): void {
  const parts = path.split('.')
  const key = parts.pop()!
  const target = parts.reduce((scope, name) => scope[name] as JsonRecord, config as JsonRecord)
  target[key] = value
}

export function validateStudioBalance(value: unknown, revision?: string) {
  const candidate = parseBalanceConfig(value)
  const canonical = structuredClone(bundledBalance)
  for (const { paths } of studioFields) for (const path of paths) writeField(canonical, path, readField(candidate, path))
  writeField(canonical, 'revision', candidate.revision)
  if (JSON.stringify(canonical) !== JSON.stringify(candidate)) throw new Error('A revisão altera campos fora do catálogo de edição do Studio.')
  const recipes = bundledBalance.crafting.recipes ?? []
  const edited = candidate.crafting.recipes
  if (!edited || edited.length !== recipes.length || edited.some(({ id, outputId, outputQuantity, successChance }, i) => {
    const recipe = recipes[i]!
    return id !== recipe.id || outputId !== recipe.outputId || outputQuantity > candidate.economy.inventory.maxCapacity || successChance !== recipe.successChance
  })) throw new Error('Conserve os identificadores, a ordem e a regra de sucesso das receitas existentes.')
  const hero = candidate.experience.hero
  if (!hero.xpThresholds && !Number.isSafeInteger(Math.ceil(hero.baseXp * hero.maxLevel ** hero.exponent * hero.maxLevel))) {
    throw new Error('A curva de XP ultrapassa o intervalo seguro de salvamento.')
  }
  if (edited.some(({ credits }) => credits > Math.max(...candidate.economy.city.goldLimits))) {
    throw new Error('BalanceConfig.crafting.recipes: o preço ultrapassa a capacidade máxima da Tesouraria.')
  }
  if (revision === undefined || revision === candidate.revision) return candidate
  writeField(canonical, 'revision', revision)
  return parseBalanceConfig(canonical)
}
