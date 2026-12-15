import { balance } from '../content/balance'
import { equipmentTier } from '../content/equipment-tiers'
import { materialSpec, relicSpec, type RelicId, type StockId } from '../content/relics'
import { baseRelicAttributes, equipmentEdition, gemSlotsFor, rarityFor } from './equipment-scaling'
import { levelFor } from './experience'
import type { Profile } from './profile'
import { addStock, findRelic, preserveMantleLook, type Relic } from './relicary'

const { evolution, transfer, grade, enchant } = balance.enhancement
type Materials = Partial<Record<StockId, number>>

function operationCost(profile: Profile, credits: number, cost: Materials) {
  const materials = (Object.entries(cost) as [StockId, number][]).map(([id, amount]) =>
    ({ id, amount, name: materialSpec(id).name, available: profile.relicary.stock[id] ?? 0 }))
  const restriction = profile.gold < credits || materials.some(({ available, amount }) => available < amount)
    ? 'Materiais ou créditos insuficientes.' : undefined
  return { credits, materials, restriction }
}

function forgeRestriction(profile: Profile, ...items: Relic[]): string | undefined {
  if (profile.pending || !profile.completed.includes('ruins')) return 'Esta operação exige a Forja aberta na base.'
  if (items.some(({ locked }) => locked)) return 'Desbloqueie as peças envolvidas.'
}

function upgradeRestriction(item: Relic): string | undefined {
  if (item.pins.length > gemSlotsFor(item)) return 'A peça resultante precisa de mais encaixes para as gemas.'
  if (item.refinedAttribute && !baseRelicAttributes(item.id)[item.refinedAttribute]) return 'A peça resultante não possui o atributo refinado.'
  if (item.enchantment && item.grade < enchant.grade) return `O encantamento exige grau ${enchant.grade}.`
  if (item.edition?.attunement && !balance.equipment.rarities[rarityFor(item)].attunement) return 'A raridade da peça não aceita a sintonia.'
}

export function evolutionDetails(profile: Profile, item: Relic, rules: typeof evolution = evolution) {
  const { category, family } = relicSpec(item.id)
  if (!family || family < rules.firstTier || (category !== 'weapon' && category !== 'armor') || !rules.categories[category]) return undefined
  const sourceTier = equipmentTier(family)!
  if (item.id !== sourceTier.weapon && item.id !== sourceTier.armor) return undefined
  const tier = equipmentTier(family + 1)
  if (!tier) return undefined

  const id = category === 'weapon' ? tier.weapon : tier.armor
  const keep = rules.preserve
  const next: Relic = {
    ...item, id, refine: keep.strengthening ? item.refine : 0,
    strengtheningStart: keep.strengthening ? item.strengtheningStart : undefined, strengtheningFailures: undefined,
    grade: keep.grade ? item.grade : grade.min, pins: keep.gems ? item.pins : [],
    refinedAttribute: keep.polishedAttribute ? item.refinedAttribute : undefined,
    enchantment: keep.enchantment ? item.enchantment : undefined,
    edition: {
      ...equipmentEdition(id, 'evolution', rarityFor(item)),
      boundTo: item.edition?.boundTo, attunement: keep.attunement ? item.edition?.attunement : undefined,
    },
  }
  const cost = operationCost(profile, rules.baseCredits + rules.creditsPerTier * (tier.id - 1),
    { [tier.materialId]: rules.residue, graft: rules.graft })
  const level = levelFor(profile.hero.xp)
  const restriction = forgeRestriction(profile, item)
    ?? (level < tier.minLevel ? `Requer nível ${tier.minLevel}.` : undefined)
    ?? (item.grade < rules.minGrade || item.refine < rules.minStrengthening
      ? `Requer grau ${rules.minGrade} e fortalecimento +${rules.minStrengthening}.` : undefined)
    ?? upgradeRestriction(next) ?? cost.restriction
  return { ...cost, restriction, next, tier, returnedGems: keep.gems ? [] : item.pins }
}

export function transferCompatibility(from: Relic, to: Relic): string | undefined {
  if (from.key === to.key) return 'Escolha outra peça como destino.'
  const source = relicSpec(from.id)
  const target = relicSpec(to.id)
  const compatibleSlot = source.category === 'accessory' || source.slots.some((slot) => target.slots.includes(slot))
  if (source.category !== target.category || !compatibleSlot
    || !source.classes.some((classId) => target.classes.includes(classId))) return 'O destino precisa ser compatível com a categoria e a classe da origem.'
  if ((target.family ?? 1) < (source.family ?? 1)) return 'O destino precisa ser do mesmo tier ou de um tier superior.'
  if (from.edition?.boundTo && from.edition.boundTo !== to.edition?.boundTo) return 'O destino precisa ter o mesmo vínculo da origem.'
}

export function transferDetails(profile: Profile, from: Relic, to: Relic, rules: typeof transfer = transfer) {
  const keep = rules.preserve
  const move = {
    strengthening: keep.strengthening && from.refine > 0,
    grade: keep.grade && from.grade > grade.min,
    gems: keep.gems && from.pins.length > 0,
    polishedAttribute: keep.polishedAttribute && !!from.refinedAttribute,
    enchantment: keep.enchantment && !!from.enchantment,
    attunement: keep.attunement && !!from.edition?.attunement,
  }
  const origin: Relic = {
    ...from, refine: move.strengthening ? 0 : from.refine, grade: move.grade ? grade.min : from.grade,
    strengtheningStart: move.strengthening ? undefined : from.strengtheningStart,
    strengtheningFailures: move.strengthening ? undefined : from.strengtheningFailures,
    pins: move.gems ? [] : from.pins,
    refinedAttribute: move.polishedAttribute ? undefined : from.refinedAttribute,
    enchantment: move.enchantment ? undefined : from.enchantment,
    edition: from.edition && move.attunement ? { ...from.edition, attunement: undefined } : from.edition,
  }
  const destination: Relic = {
    ...to, refine: move.strengthening ? from.refine : to.refine, grade: move.grade ? from.grade : to.grade,
    strengtheningStart: move.strengthening ? from.strengtheningStart : to.strengtheningStart,
    strengtheningFailures: move.strengthening ? undefined : to.strengtheningFailures,
    pins: move.gems ? [...to.pins, ...from.pins] : to.pins,
    refinedAttribute: move.polishedAttribute ? from.refinedAttribute : to.refinedAttribute,
    enchantment: move.enchantment ? from.enchantment : to.enchantment,
    edition: to.edition && move.attunement ? { ...to.edition, attunement: from.edition?.attunement } : to.edition,
  }
  const cost = operationCost(profile, rules.credits, { graft: rules.graft })
  const needsLevel = to.edition?.level ?? 1
  const conflict = move.strengthening && to.refine > 0 || move.grade && to.grade > grade.min
    || move.polishedAttribute && !!to.refinedAttribute || move.enchantment && !!to.enchantment
    || move.attunement && (!to.edition || !!to.edition.attunement)
  const restriction = forgeRestriction(profile, from, to) ?? transferCompatibility(from, to)
    ?? (levelFor(profile.hero.xp) < needsLevel ? `Requer nível ${needsLevel}.` : undefined)
    ?? (!Object.values(move).some(Boolean) ? 'A origem precisa ter uma melhoria transferível.' : undefined)
    ?? (conflict ? 'O destino já tem uma melhoria no mesmo espaço ou não aceita a sintonia.' : undefined)
    ?? upgradeRestriction(destination) ?? upgradeRestriction(origin) ?? cost.restriction
  return { ...cost, restriction, origin, destination, move }
}

function applyMigration(profile: Profile, plan: ReturnType<typeof operationCost>, replacements: Relic[], returnedGems: Relic['pins'] = []): Profile {
  if (plan.restriction) throw new Error(plan.restriction)
  const changes: Materials = Object.fromEntries(plan.materials.map(({ id, amount }) => [id, -amount]))
  for (const pin of returnedGems) changes[pin] = (changes[pin] ?? 0) + 1
  const relicary = addStock(profile.relicary, changes)
  const relics = relicary.relics.map((item) => replacements.find(({ key }) => key === item.key) ?? item)
  return {
    ...profile, gold: profile.gold - plan.credits,
    relicary: preserveMantleLook(relicary, { ...relicary, relics }),
  }
}

export function evolveEquipment(profile: Profile, key: string, expectedId: RelicId): Profile {
  const item = findRelic(profile.relicary, key)
  if (item.id !== expectedId) throw new Error('A peça já mudou. Confira a nova evolução na Forja.')
  const plan = evolutionDetails(profile, item)
  if (!plan) throw new Error('Esta peça não tem evolução de tier disponível.')
  return applyMigration(profile, plan, [plan.next], plan.returnedGems)
}

export function transferEquipment(profile: Profile, source: string, target: string): Profile {
  const plan = transferDetails(profile, findRelic(profile.relicary, source), findRelic(profile.relicary, target))
  return applyMigration(profile, plan, [plan.origin, plan.destination])
}
