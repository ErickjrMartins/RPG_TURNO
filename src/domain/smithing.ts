import { balance } from '../content/balance'
import { familyMaterialId } from '../content/material-families'
import { isEquipmentRate, rarities, rarityRank, type EquipmentRate } from '../content/rarities'
import { materialSpec, relicAttributes, relicSpec, type RelicAttribute, type StockId } from '../content/relics'
import { baseRelicAttributes, equipmentBonuses, rarityFor } from './equipment-scaling'
import { levelFor } from './experience'
import type { Profile } from './profile'
import { addStock, findRelic, type Relic } from './relicary'

export type SmithingAction = { kind: 'polish'; attribute: RelicAttribute } | { kind: 'enchant'; rate: EquipmentRate } | { kind: 'ascend' }
const { polish, enchant, ascend, grade } = balance.enhancement

export function smithingAction(value: string | undefined): SmithingAction | undefined {
  if (value === 'ascend') return { kind: 'ascend' }
  const [kind, choice] = (value ?? '').split(':')
  if (kind === 'enchant' && isEquipmentRate(choice)) return { kind, rate: choice }
  const attribute = relicAttributes.find((key) => key === choice)
  if (kind === 'polish' && attribute) return { kind, attribute }
  return undefined
}

export function smithingDetails(profile: Profile, item: Relic, action: SmithingAction) {
  const tier = relicSpec(item.id).family ?? 1
  const level = item.edition?.level ?? 1
  const mats = (family: Parameters<typeof familyMaterialId>[1]) => familyMaterialId(tier, family)
  let cost: Partial<Record<StockId, number>>
  let credits: number
  let next = item
  let rule: string | undefined
  if (action.kind === 'polish') {
    credits = balance.economy.workshopFees.polish
    cost = { [mats('stone')]: polish.stone, [mats('crystal')]: polish.crystal }
    if (!baseRelicAttributes(item.id)[action.attribute]) rule = 'A peça precisa ter esse atributo de base.'
    else if (item.refinedAttribute === action.attribute) rule = 'Atributo já refinado.'
    else next = { ...item, refinedAttribute: action.attribute }
  } else if (action.kind === 'enchant') {
    credits = balance.economy.workshopFees.enchant
    cost = { [mats('essence')]: enchant.essence, [mats('catalyst')]: enchant.catalyst }
    if (item.grade < enchant.grade) rule = `Requer grau ${enchant.grade}.`
    else if (item.enchantment === action.rate) rule = 'Encantamento já aplicado.'
    else {
      next = { ...item, enchantment: action.rate }
      const withEnchant = equipmentBonuses(next)
      const unenchanted = equipmentBonuses({ ...item, enchantment: undefined })
      if (withEnchant[action.rate] <= unenchanted[action.rate]) rule = 'O atributo atingiu o limite da peça.'
    }
  } else {
    cost = { [mats('ascension')]: ascend.material, [mats('boss-core')]: ascend.core }
    credits = ascend.credits
    const current = rarityRank(rarityFor(item))
    const rarity = rarities[current + 1]
    if (item.ascended) rule = 'Esta peça já foi ascendida.'
    else if (!rarity) rule = 'Raridade máxima.'
    else if (!item.edition) rule = 'Requer uma relíquia com raridade e nível de equipamento.'
    else if (current < rarityRank(ascend.minRarity) || item.grade < grade.max || item.refine < ascend.strengthening) {
      rule = `Requer ${ascend.minRarity} ou superior, grau ${grade.max} e fortalecimento +${ascend.strengthening}.`
    } else next = { ...item, ascended: true, edition: { ...item.edition, rarity } }
  }
  const materials = (Object.entries(cost) as [StockId, number][])
    .map(([id, amount]) => ({ id, amount, name: materialSpec(id).name, available: profile.relicary.stock[id] ?? 0 }))
  let restriction = rule
  if (item.locked || profile.pending || !profile.completed.includes('ruins')) restriction = 'A operação exige uma peça desbloqueada e a Forja aberta na base.'
  else if (levelFor(profile.hero.xp) < level) restriction = `Requer nível ${level}.`
  else if (!rule && (profile.gold < credits || materials.some(({ available, amount }) => available < amount))) restriction = 'Materiais ou créditos insuficientes.'
  return { next, attributes: equipmentBonuses(next), materials, credits, restriction }
}

export function smithRelic(profile: Profile, key: string, action: SmithingAction): Profile {
  const item = findRelic(profile.relicary, key)
  const { next, materials, credits, restriction } = smithingDetails(profile, item, action)
  if (restriction) throw new Error(restriction)
  const relicary = addStock(profile.relicary, Object.fromEntries(materials.map(({ id, amount }) => [id, -amount])))
  return { ...profile, gold: profile.gold - credits, relicary: {
    ...relicary, relics: relicary.relics.map((entry) => entry.key === key ? next : entry),
  } }
}
