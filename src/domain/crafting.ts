import { materialSpec, relicSpec, type RelicId, type StockId } from '../content/relics'
import { balance } from '../content/balance'
import { familyMaterialId, type MaterialFamily } from '../content/material-families'
import { equipmentEdition, equipmentRecipe } from './equipment-scaling'
import { levelFor } from './experience'
import type { Profile } from './profile'
import { addRelic, addStock } from './relicary'

export type CraftMethod = 'standard' | 'fragments' | 'regional'

function recipeFor(id: RelicId, method: CraftMethod): ReturnType<typeof equipmentRecipe> {
  const original = equipmentRecipe(id)
  if (!original || method === 'standard') return original
  if (method === 'fragments') {
    if (id !== 'ash-mantle') return undefined
    const conversion = balance.crafting.fragmentRecipe
    return {
      ...original, id: 'forge-watch-blueprint', credits: 0,
      materials: { 'relic-fragment': conversion.fragments, ...(conversion.ash ? { ash: conversion.ash } : {}) },
    }
  }
  const spec = relicSpec(id)
  if (spec.category === 'accessory') return undefined
  const inputs = balance.materials.regionalGear[spec.category]
  const materials = Object.fromEntries((Object.entries(inputs) as [MaterialFamily, number][]).map(([family, quantity]) =>
    [familyMaterialId(spec.family ?? 1, family), quantity]))
  return { ...original, id: `forge-regional-${id}`, materials }
}

export function craftingDetails(profile: Profile, id: RelicId, method: CraftMethod = 'standard') {
  const recipe = recipeFor(id, method)
  const level = equipmentEdition(id, 'craft').level
  const materials = recipe ? Object.entries(recipe.materials) as [StockId, number][] : []
  let restriction: string | undefined
  if (!recipe) restriction = 'Receita indisponível.'
  else if (profile.pending || !profile.completed.includes('ruins')) restriction = 'A Forja abre na base após a primeira missão.'
  else if (levelFor(profile.hero.xp) < level) restriction = `Requer nível ${level}.`
  else if (method === 'fragments' && !profile.relicary.stock['watch-blueprint']) restriction = 'Requer o Diagrama de Vigília.'
  else if (profile.relicary.relics.length >= profile.relicary.capacity) restriction = 'Libere espaço para a peça.'
  else if (profile.gold < recipe.credits) restriction = 'Créditos insuficientes.'
  else if (materials.some(([material, amount]) => (profile.relicary.stock[material] ?? 0) < amount)) {
    restriction = 'Materiais insuficientes.'
  }
  return { recipe, level, materials: materials.map(([id, amount]) => ({ id, amount, name: materialSpec(id).name })), restriction }
}

export function craftRelic(profile: Profile, id: RelicId, method: CraftMethod = 'standard'): Profile {
  const { recipe, materials, restriction } = craftingDetails(profile, id, method)
  if (!recipe || restriction) throw new Error(restriction ?? 'Receita indisponível.')
  const usedKeys = new Set(profile.relicary.relics.map(({ key }) => key))
  let ordinal = profile.nextAttempt
  let key = `forge-${id}-${ordinal}`
  while (usedKeys.has(key)) key = `forge-${id}-${++ordinal}`
  const relicary = addStock(profile.relicary, Object.fromEntries(materials.map(({ id, amount }) => [id, -amount])))
  return { ...profile, gold: profile.gold - recipe.credits, relicary: addRelic(relicary, id, key, 'craft') }
}
