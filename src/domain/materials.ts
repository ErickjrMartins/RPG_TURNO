import { balance } from '../content/balance'
import { equipmentTier } from '../content/equipment-tiers'
import { familyMaterialId } from '../content/material-families'
import { familyMaterial, materialSpec, type FamilyMaterial, type StockId } from '../content/materials'
import { grantCredits, merchantBlock } from './economy'
import { levelFor } from './experience'
import type { Profile } from './profile'
import { addStock } from './relicary'

export const materialActions = ['refine', 'convert', 'residue', 'sell'] as const
export type MaterialAction = typeof materialActions[number]

interface MaterialTask {
  action: MaterialAction
  input: { id: StockId; quantity: number }
  output?: { id: StockId; quantity: number }
  credits: number
  level: number
}

export function materialTasks(profile: Profile, material: FamilyMaterial, now = Date.now()) {
  const config = balance.materials
  const tasks: MaterialTask[] = []
  const rule = config.families[material.family]
  const tier = equipmentTier(material.tier)!
  const next = equipmentTier(material.tier + 1)
  const heroLevel = levelFor(profile.hero.xp)
  const fees = balance.economy.workshopFees
  if (next) tasks.push({
    action: 'refine', input: { id: material.id, quantity: rule.refineUnits },
    output: { id: familyMaterialId(next.id, material.family), quantity: 1 },
    credits: -fees.refineMaterial, level: next.minLevel,
  })
  tasks.push({
    action: 'convert', input: { id: material.id, quantity: rule.recycle.input },
    output: { id: rule.recycle.output, quantity: rule.recycle.quantity },
    credits: -fees.convertMaterial, level: 1,
  })
  if (material.family === 'ore' && tier.id > 1) tasks.push({
    action: 'residue', input: { id: tier.materialId, quantity: config.residueInput },
    output: { id: material.id, quantity: 1 }, credits: -fees.concentrateResidue, level: tier.minLevel,
  })
  tasks.push({ action: 'sell', input: { id: material.id, quantity: 1 }, credits: material.price, level: 1 })
  return tasks.map((task) => {
    let restriction: string | undefined
    if (profile.pending || !profile.completed.includes('ruins')) restriction = 'A Oficina abre na base após a primeira missão.'
    else if (heroLevel < task.level) restriction = `Requer nível ${task.level}.`
    else if ((profile.relicary.stock[task.input.id] ?? 0) < task.input.quantity) restriction = 'Material insuficiente.'
    else if (task.credits < 0 && profile.gold < -task.credits) restriction = 'Créditos insuficientes.'
    else if (task.credits > 0) restriction = merchantBlock(profile, task.credits, now)
    return { ...task, restriction }
  })
}

export function workMaterial(profile: Profile, id: string, action: MaterialAction, now = Date.now()): { profile: Profile; message: string } {
  const material = familyMaterial(id)
  const task = material && materialTasks(profile, material, now).find((entry) => entry.action === action)
  if (!task) throw new Error('Operação de material indisponível.')
  if (task.restriction) throw new Error(task.restriction)
  const changes: Partial<Record<StockId, number>> = { [task.input.id]: -task.input.quantity }
  if (task.output) changes[task.output.id] = (changes[task.output.id] ?? 0) + task.output.quantity
  const paid = task.credits > 0 ? grantCredits(profile, task.credits, now, 'merchant') : { ...profile, gold: profile.gold + task.credits }
  return {
    profile: { ...paid, relicary: addStock(profile.relicary, changes) },
    message: task.output ? `Recebido: ${task.output.quantity} × ${materialSpec(task.output.id).name}.` : `Recebido: ${task.credits} créditos.`,
  }
}
