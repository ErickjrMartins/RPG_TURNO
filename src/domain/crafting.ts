import { materialSpec, relicSpec, type RelicId, type StockId } from '../content/relics'
import { balance } from '../content/balance'
import { zones } from '../content/campaign'
import { equipmentTier, tierChallengeZone } from '../content/equipment-tiers'
import { familyMaterialId, type MaterialFamily } from '../content/material-families'
import { materialOrigins } from '../content/material-sources'
import type { Rarity } from '../content/rarities'
import { equipmentBonuses, equipmentEdition, equipmentRecipe, gemSlotsFor } from './equipment-scaling'
import { levelFor } from './experience'
import type { Profile } from './profile'
import { addStock, createRelic } from './relicary'
import { ingredientCost } from './recipe-scaling'

export type CraftMethod = 'standard' | 'fragments' | 'regional' | 'signature'
type BaseRecipe = NonNullable<ReturnType<typeof equipmentRecipe>>
type RecipeVariant = BaseRecipe & { blueprint?: StockId; rarity?: Rarity; origin: string }

export function craftMethodFor(recipeId?: string): CraftMethod {
  if (recipeId === 'forge-watch-blueprint') return 'fragments'
  if (recipeId?.startsWith('forge-regional-')) return 'regional'
  if (recipeId?.startsWith('forge-legendary-')) return 'signature'
  return 'standard'
}

function familyIngredients(tier: number, inputs: Partial<Record<MaterialFamily, number>>): BaseRecipe['materials'] {
  return Object.fromEntries((Object.entries(inputs) as [MaterialFamily, number][]).map(([family, amount]) => [familyMaterialId(tier, family), amount]))
}

export function recipeFor(id: RelicId, method: CraftMethod): RecipeVariant | undefined {
  const original = equipmentRecipe(id)
  if (!original) return undefined
  if (method === 'standard') return { ...original, origin: 'Catálogo da Forja de Selamento' }
  if (method === 'fragments') {
    if (id !== 'ash-mantle') return undefined
    const conversion = balance.crafting.fragmentRecipe
    return { ...original, id: 'forge-watch-blueprint', credits: 0, blueprint: 'watch-blueprint', origin: 'Diagrama de Vigília · Torre das Cinzas',
      materials: { 'relic-fragment': conversion.fragments, ...(conversion.ash ? { ash: conversion.ash } : {}) } }
  }
  if (method === 'signature') {
    const signature = balance.crafting.signature
    const tier = equipmentTier(signature.tier)!
    if (id !== tier.weapon) return undefined
    return { ...original, id: `forge-legendary-${id}`, credits: signature.credits, blueprint: signature.blueprint, rarity: signature.rarity,
      origin: `Projeto obtido ao vencer o Desafio T${tier.id} da ${zones[tierChallengeZone].name}`,
      materials: familyIngredients(tier.id, signature.materials) }
  }
  const spec = relicSpec(id)
  if (spec.category === 'accessory') return undefined
  return { ...original, id: `forge-regional-${id}`, origin: 'Catálogo de materiais da Forja de Selamento',
    materials: familyIngredients(spec.family ?? 1, balance.materials.regionalGear[spec.category]) }
}

function ingredient(profile: Profile, id: StockId, amount: number, limited = false) {
  const available = profile.relicary.stock[id] ?? 0
  return { id, amount, available, limited, missing: Math.max(0, amount - available), name: materialSpec(id).name, sources: materialOrigins(id) }
}

export function craftingDetails(profile: Profile, id: RelicId, method: CraftMethod = 'standard') {
  const base = recipeFor(id, method)
  const spec = relicSpec(id)
  const level = equipmentEdition(id, 'craft').level
  const rarity = base?.rarity ?? spec.rarity
  const tier = equipmentTier(spec.family ?? 1)!
  const materials = base ? (Object.entries(base.materials) as [StockId, number][]).map(([id, baseAmount]) => {
    const cost = ingredientCost(id, baseAmount, { tier: tier.id, rarity, category: spec.category, method })
    return ingredient(profile, id, cost.amount, cost.limited)
  }) : []
  const recipe = base && { ...base, materials: Object.fromEntries(materials.map(({ id, amount }) => [id, amount])) as BaseRecipe['materials'] }
  const blueprint = recipe?.blueprint ? ingredient(profile, recipe.blueprint, 1) : undefined
  const preview = recipe ? createRelic(id, 'preview', 'craft', rarity, recipe.id) : undefined
  const restrictions: string[] = []
  if (!recipe) restrictions.push('Receita indisponível.')
  else {
    if (profile.pending || !profile.completed.includes('ruins')) restrictions.push('A Forja abre na base após a primeira missão.')
    if (levelFor(profile.hero.xp) < level) restrictions.push(`Requer nível ${level}.`)
    if (blueprint?.missing) restrictions.push(`Desbloqueio necessário · ${blueprint.name}.`)
    if (profile.relicary.relics.length + recipe.outputQuantity > profile.relicary.capacity) restrictions.push('Libere espaço para a peça.')
    if (profile.gold < recipe.credits) restrictions.push('Créditos insuficientes.')
    if (materials.some(({ missing }) => missing)) restrictions.push('Materiais insuficientes.')
  }
  return {
    recipe, level, rarity, tier, materials, blueprint, restrictions, restriction: restrictions[0],
    preview, attributes: preview && equipmentBonuses(preview), gemSlots: preview && gemSlotsFor(preview),
  }
}

export function finishForgeOrder(profile: Profile, id: RelicId, quantity: number, rarity: Rarity, source: 'craft' | 'commission', recipeId?: string): Profile {
  const usedKeys = new Set(profile.relicary.relics.map(({ key }) => key))
  let ordinal = profile.nextCraft ?? 1
  const crafted = Array.from({ length: quantity }, () => {
    let key = `forge-${id}-v2-${ordinal++}`
    while (usedKeys.has(key)) key = `forge-${id}-v2-${ordinal++}`
    return createRelic(id, key, source, rarity, recipeId)
  })
  return { ...profile, nextCraft: ordinal, relicary: { ...profile.relicary, relics: [...profile.relicary.relics, ...crafted] } }
}

export function craftRelic(profile: Profile, id: RelicId, method: CraftMethod = 'standard'): Profile {
  const { recipe, materials, rarity, restriction } = craftingDetails(profile, id, method)
  if (!recipe || restriction) throw new Error(restriction ?? 'Receita indisponível.')
  const relicary = addStock(profile.relicary, Object.fromEntries(materials.map(({ id, amount }) => [id, -amount])))
  return finishForgeOrder({ ...profile, gold: profile.gold - recipe.credits, relicary }, id, recipe.outputQuantity, rarity, 'craft', recipe.id)
}
