import { balance } from '../content/balance'
import { isEquipmentRate, isRarity, rarityRank, type EquipmentRate, type Rarity } from '../content/rarities'
import type { TroopId } from '../content/adventure'
import { isEquipmentSet, type EquipmentSetId, type SetCombatEffects } from '../content/equipment-sets'
import { equipmentOutfits, isOutfitId } from '../content/equipment-outfits'
import { equipmentRateKeys, gearSlots, materialSpec, pins, relicAttributes, relics, relicSetBonuses, relicSpec, stock, type GearSlot, type GlyphId, type Lineage, type MasteryPath, type PinId, type RelicAttribute, type RelicId, type StockId } from '../content/relics'
import { baseRelicAttributes, equipmentBlock, equipmentBonuses, equipmentEdition, gemSlotsFor, rarityFor, type EquipmentEdition, type EquipmentOwner, type EquipmentSource, type GearWearer } from './equipment-scaling'

const enhancement = balance.enhancement
const inventory = balance.economy.inventory

export interface Relic {
  key: string
  id: RelicId
  refine: number
  grade: number
  pins: PinId[]
  locked: boolean
  edition?: EquipmentEdition
  refinedAttribute?: RelicAttribute
  enchantment?: EquipmentRate
  ascended?: true
  strengtheningStart?: number
  strengtheningFailures?: number
  setMark?: EquipmentSetId
}

export interface Mastery {
  level: number
  5?: MasteryPath
  10?: MasteryPath
}

export interface Relicary {
  relics: Relic[]
  slots: Partial<Record<GearSlot, string>>
  mantleLooks?: string[]
  troopGear: Partial<Record<TroopId, string>>
  stock: Partial<Record<StockId, number>>
  glyphs: GlyphId[]
  lineage: Lineage | null
  unlockedLineages: Lineage[]
  mastery: Record<string, Mastery>
  capacity: number
}

export function newRelicary(): Relicary {
  return { relics: [], slots: {}, troopGear: {}, stock: {}, glyphs: [], lineage: null, unlockedLineages: [], mastery: {}, capacity: inventory.initialCapacity }
}

export function isRelicId(value: unknown): value is RelicId { return typeof value === 'string' && Object.hasOwn(relics, value) }
export function isGearSlot(value: unknown): value is GearSlot { return typeof value === 'string' && Object.hasOwn(gearSlots, value) }
export function isStock(value: unknown): value is StockId { return typeof value === 'string' && Object.hasOwn(stock, value) }
export function isPin(value: unknown): value is PinId { return typeof value === 'string' && Object.hasOwn(pins, value) }
export function isGlyph(value: unknown): value is GlyphId { return value === 'glyph-pest' || value === 'glyph-void' }
export function isLineage(value: unknown): value is Lineage { return value === 'pest' || value === 'void' }
export function isPath(value: unknown): value is MasteryPath { return value === 'safe' || value === 'oath' }

function isRecord(value: unknown): value is Record<string, unknown> { return !!value && typeof value === 'object' && !Array.isArray(value) }
function within(value: unknown, min: number, max: number): value is number { return typeof value === 'number' && Number.isSafeInteger(value) && value >= min && value <= max }
function isEdition(value: unknown, id: RelicId): value is EquipmentEdition {
  if (!isRecord(value) || typeof value.source !== 'string' || !Object.hasOwn(balance.equipment.acquisitionLevels, value.source)
    || !within(value.level, 1, 9999)) return false
  const spec = relicSpec(id)
  if (value.rarity !== undefined && (!isRarity(value.rarity) || rarityRank(value.rarity) < rarityRank(spec.rarity))) return false
  if (value.recipeId !== undefined && (value.source !== 'craft' || typeof value.recipeId !== 'string' || !/^[a-z0-9-]{1,60}$/.test(value.recipeId))) return false
  const rarity = value.rarity ?? spec.rarity
  if (value.attunement !== undefined && (!isEquipmentRate(value.attunement) || !balance.equipment.rarities[rarity].attunement)) return false
  return value.boundTo === undefined || (spec.binding === 'on-equip'
    && (value.boundTo === 'hero' || (spec.troop === true && (value.boundTo === 'sentry' || value.boundTo === 'bowman'))))
}

function isRelic(value: unknown): value is Relic {
  return isRecord(value) && typeof value.key === 'string' && /^[a-z0-9-]{1,60}$/.test(value.key)
    && isRelicId(value.id) && within(value.refine, 0, enhancement.refine.maxRank) && within(value.grade, enhancement.grade.min, enhancement.grade.max)
    && (value.strengtheningStart === undefined || within(value.strengtheningStart, 0, value.refine - 1))
    && (value.strengtheningFailures === undefined
      || (value.refine < enhancement.refine.maxRank && within(value.strengtheningFailures, 1, Number.MAX_SAFE_INTEGER)))
    && (value.setMark === undefined || isEquipmentSet(value.setMark))
    && (value.edition !== undefined || !relicSpec(value.id).family)
    && (value.edition === undefined || isEdition(value.edition, value.id))
    && (value.refinedAttribute === undefined || relicAttributes.some((key) => key === value.refinedAttribute && !!baseRelicAttributes(value.id as RelicId)[key]))
    && (value.enchantment === undefined || isEquipmentRate(value.enchantment))
    && (value.ascended === undefined || (value.ascended === true && !!value.edition?.rarity))
    && typeof value.locked === 'boolean' && Array.isArray(value.pins) && value.pins.every(isPin)
    && value.pins.length <= gemSlotsFor({ id: value.id, grade: value.grade, edition: value.edition })
}

export function isRelicary(value: unknown): value is Relicary {
  if (!isRecord(value) || !Array.isArray(value.relics) || !value.relics.every(isRelic)
    || !isRecord(value.slots) || !isRecord(value.troopGear) || !isRecord(value.stock) || !isRecord(value.mastery)) return false
  const entries = new Map(value.relics.map((entry) => [entry.key, entry]))
  const keys = [...Object.values(value.slots), ...Object.values(value.troopGear)]
  return entries.size === value.relics.length && new Set(keys).size === keys.length
    && (value.mantleLooks === undefined || (!!value.slots.mantle && Array.isArray(value.mantleLooks)
      && value.mantleLooks.length <= 16 && value.mantleLooks.every(isOutfitId)))
    && Object.entries(value.slots).every(([slot, key]) => isGearSlot(slot) && typeof key === 'string'
      && !!entries.get(key) && relicSpec(entries.get(key)!.id).slots.includes(slot) && matchesOwner(entries.get(key)!, 'hero'))
    && Object.entries(value.troopGear).every(([id, key]) => ['sentry', 'bowman'].includes(id)
      && typeof key === 'string' && !!entries.get(key) && relicSpec(entries.get(key)!.id).troop === true && matchesOwner(entries.get(key)!, id as TroopId))
    && Object.entries(value.stock).every(([id, count]) => isStock(id) && within(count, 0, Number.MAX_SAFE_INTEGER))
    && Array.isArray(value.glyphs) && value.glyphs.length <= 3 && value.glyphs.every(isGlyph)
    && Array.isArray(value.unlockedLineages) && value.unlockedLineages.every(isLineage)
    && (value.lineage === null || (isLineage(value.lineage) && value.unlockedLineages.includes(value.lineage)))
    && Object.entries(value.mastery).every(([id, entry]) => /^[a-z][a-z-]{0,24}$/.test(id) && isRecord(entry) && within(entry.level, 1, enhancement.mastery.maxRank)
      && (entry[5] === undefined || (entry.level >= 5 && isPath(entry[5])))
      && (entry[10] === undefined || (entry.level >= 10 && isPath(entry[10]))))
    && within(value.capacity, inventory.initialCapacity, inventory.maxCapacity)
}

export function createRelic(id: RelicId, key: string, source?: EquipmentSource, rarity?: Rarity, recipeId?: string): Relic {
  const item: Relic = { key, id, refine: 0, grade: enhancement.grade.min, pins: [], locked: false }
  if (source || relicSpec(id).family) item.edition = equipmentEdition(id, source ?? 'test', rarity)
  if (item.edition?.source === 'craft' && recipeId) item.edition.recipeId = recipeId
  return item
}

export function addRelic(relicary: Relicary, id: RelicId, key: string = id, source?: EquipmentSource, rarity?: Rarity): Relicary {
  if (relicary.relics.some((entry) => entry.key === key)) return relicary
  return { ...relicary, relics: [...relicary.relics, createRelic(id, key, source, rarity)] }
}

export function addStock(relicary: Relicary, changes: Partial<Record<StockId, number>>): Relicary {
  const next = { ...relicary.stock }
  for (const id of Object.keys(changes) as StockId[]) {
    const delta = changes[id]
    const amount = delta === undefined ? 0 : delta
    if (!isStock(id) || !Number.isSafeInteger(amount)) throw new Error('Material ou quantidade inválida.')
    const count = (next[id] ?? 0) + amount
    if (!Number.isSafeInteger(count) || count < 0) throw new Error(`Quantidade insuficiente de ${materialSpec(id).name}.`)
    if (count) next[id] = count
    else delete next[id]
  }
  return { ...relicary, stock: next }
}

export function findRelic(relicary: Relicary, key: string): Relic {
  const item = relicary.relics.find((entry) => entry.key === key)
  if (!item) throw new Error('Relíquia indisponível.')
  return item
}

export function equipped(relicary: Relicary, key: string): boolean {
  return Object.values(relicary.slots).includes(key) || Object.values(relicary.troopGear).includes(key)
}

export function relicSpace(relicary: Relicary) {
  const used = Math.min(relicary.relics.length, relicary.capacity)
  return { used, free: relicary.capacity - used, reserved: relicary.relics.length - used }
}

export function reserveEquipBlock(relicary: Relicary, key: string): string | undefined {
  if (relicary.relics.findIndex((item) => item.key === key) >= relicary.capacity && !equipped(relicary, key)) {
    return 'Libere espaço na Bolsa para equipar esta peça da reserva.'
  }
}

export function quickEquipSlot(relicary: Relicary, item: Relic): GearSlot {
  const slots = relicSpec(item.id).slots
  return slots.find((id) => relicary.slots[id] === item.key) ?? slots.find((id) => !relicary.slots[id]) ?? slots[0]!
}

function editRelic(relicary: Relicary, key: string, change: (item: Relic) => Relic): Relicary {
  return { ...relicary, relics: relicary.relics.map((entry) => entry.key === key ? change(entry) : entry) }
}

export function attuneRelic(relicary: Relicary, key: string, attunement: EquipmentRate): Relicary {
  const item = findRelic(relicary, key)
  if (!item.edition || !balance.equipment.rarities[rarityFor(item)].attunement) {
    throw new Error('A sintonia exige uma relíquia épica ou superior.')
  }
  if (item.edition.attunement === attunement) return relicary
  const edition = { ...item.edition, attunement }
  return editRelic(relicary, key, (entry) => ({ ...entry, edition }))
}

function matchesOwner(item: Relic, owner: EquipmentOwner): boolean {
  return !item.edition?.boundTo || item.edition.boundTo === owner
}

export function preserveMantleLook(previous: Relicary, next: Relicary): Relicary {
  if (!next.slots.mantle) {
    if (!next.mantleLooks) return next
    const clean = { ...next }
    delete clean.mantleLooks
    return clean
  }
  const former = previous.relics.find(({ key }) => key === previous.slots.mantle)?.id
  const current = next.relics.find(({ key }) => key === next.slots.mantle)?.id
  if (!former || former === current || !equipmentOutfits.has(former)) return next
  const mantleLooks = [...new Set([former, ...(previous.mantleLooks ?? [])])].slice(0, 16)
  return { ...next, mantleLooks }
}

export function equipRelic(relicary: Relicary, key: string, slot: GearSlot | TroopId): Relicary {
  const item = findRelic(relicary, key)
  const restriction = reserveEquipBlock(relicary, key)
  if (restriction) throw new Error(restriction)
  const spec = relicSpec(item.id)
  const owner: EquipmentOwner = isGearSlot(slot) ? 'hero' : slot
  if (!matchesOwner(item, owner)) throw new Error('Esta relíquia está vinculada a outro portador.')
  const slots = Object.fromEntries(Object.entries(relicary.slots).filter(([, active]) => active !== key))
  const troopGear = Object.fromEntries(Object.entries(relicary.troopGear).filter(([, active]) => active !== key))
  if (isGearSlot(slot)) {
    if (!spec.slots.includes(slot)) throw new Error('A relíquia não cabe neste slot.')
    slots[slot] = key
  } else {
    if (!spec.troop) throw new Error('Esta relíquia é exclusiva do herói.')
    troopGear[slot] = key
  }
  const equippedBag = preserveMantleLook(relicary, { ...relicary, slots, troopGear })
  if (item.edition && !item.edition.boundTo && spec.binding === 'on-equip') {
    const edition = { ...item.edition, boundTo: owner }
    return editRelic(equippedBag, key, (entry) => ({ ...entry, edition }))
  }
  return equippedBag
}

export function lockRelic(relicary: Relicary, key: string): Relicary {
  findRelic(relicary, key)
  return editRelic(relicary, key, (entry) => ({ ...entry, locked: !entry.locked }))
}

export function markRelicSet(relicary: Relicary, key: string, setMark: EquipmentSetId | undefined): Relicary {
  const item = findRelic(relicary, key)
  if (item.locked) throw new Error('Desbloqueie a peça antes de alterar o sigilo.')
  if (setMark === item.setMark) return relicary
  return editRelic(relicary, key, (entry) => ({ ...entry, setMark }))
}

export function gradeRelic(relicary: Relicary, key: string): Relicary {
  const item = findRelic(relicary, key)
  const grade = enhancement.grade
  if (item.grade >= grade.max) throw new Error('Grau máximo.')
  const first = item.grade === grade.min
  return editRelic(addStock(relicary, { 'curse-core': -grade.curseCore, [first ? 'ichor' : 'awakening']: -(first ? grade.firstIchor : grade.laterAwakening) }), key,
    (entry) => ({ ...entry, grade: entry.grade + 1 }))
}

export function setPin(relicary: Relicary, key: string, pin: PinId): Relicary {
  const item = findRelic(relicary, key)
  if (item.pins.length >= gemSlotsFor(item)) throw new Error('Todos os encaixes estão ocupados.')
  return editRelic(addStock(relicary, { [pin]: -1 }), key, (entry) => ({ ...entry, pins: [...entry.pins, pin] }))
}

export function removePin(relicary: Relicary, key: string, index: number): Relicary {
  const item = findRelic(relicary, key)
  const pin = item.pins[index]
  if (!pin) throw new Error('Encaixe vazio.')
  return editRelic(addStock(relicary, { [pin]: 1 }), key, (entry) => ({ ...entry, pins: entry.pins.filter((_, position) => position !== index) }))
}

export function dismantleSelection(relicary: Relicary): Relic[] {
  return relicary.relics.filter((entry) => !entry.locked && !equipped(relicary, entry.key)
    && rarityRank(rarityFor(entry)) < rarityRank('Raro'))
}

export function dismantleRelics(relicary: Relicary): Relicary {
  return dismantlePieces(relicary, dismantleSelection(relicary))
}

export function dismantleRelic(relicary: Relicary, key: string): Relicary {
  const item = findRelic(relicary, key)
  if (item.locked || equipped(relicary, key)) throw new Error('Desequipe e desbloqueie a peça para desmontar.')
  return dismantlePieces(relicary, [item])
}

export function dismantleRewards(selected: readonly Relic[]): Partial<Record<StockId, number>> {
  const supplies: Partial<Record<StockId, number>> = { ash: enhancement.dismantleAsh * selected.length }
  for (const entry of selected) for (const pin of entry.pins) supplies[pin] = (supplies[pin] ?? 0) + 1
  return supplies
}

function dismantlePieces(relicary: Relicary, selected: readonly Relic[]): Relicary {
  if (!selected.length) throw new Error('Nenhuma peça elegível.')
  const removed = new Set(selected.map((entry) => entry.key))
  return addStock({ ...relicary, relics: relicary.relics.filter((entry) => !removed.has(entry.key)) }, dismantleRewards(selected))
}

export function organizeRelics(relicary: Relicary): Relicary {
  const stored = relicary.relics.slice(0, relicary.capacity).sort((a, b) => rarityRank(rarityFor(b)) - rarityRank(rarityFor(a))
    || (relicSpec(b.id).family ?? 1) - (relicSpec(a.id).family ?? 1)
    || relicSpec(a.id).name.localeCompare(relicSpec(b.id).name, 'pt-BR'))
  return { ...relicary, relics: [...stored, ...relicary.relics.slice(relicary.capacity)] }
}

export const relicBonuses = equipmentBonuses

function equippedFor(relicary: Relicary, wearer: GearWearer) {
  const keys = wearer.owner === 'hero' ? Object.values(relicary.slots) : [relicary.troopGear[wearer.owner]]
  return relicary.relics.filter((item) => keys.includes(item.key) && !equipmentBlock(item, wearer))
}

function resonantSets(items: readonly Relic[]) {
  const sets = new Map<ReturnType<typeof relicSpec>['setId'], Relic[]>()
  for (const item of items) {
    if (item.setMark) continue
    const id = relicSpec(item.id).setId
    const pieces = sets.get(id)
    if (pieces) pieces.push(item)
    else sets.set(id, [item])
  }
  return [...sets.entries()].filter(([, pieces]) => {
    return new Set(pieces.map(({ id }) => id)).size >= 2
      && pieces.some((item) => item.edition && balance.equipment.rarities[rarityFor(item)].resonance)
  }).map(([id]) => id)
}

export function activeGearSets(relicary: Relicary, wearer: GearWearer) {
  return resonantSets(equippedFor(relicary, wearer))
}

function countGearSets(items: readonly Relic[]) {
  const counts = new Map<EquipmentSetId, number>()
  for (const { setMark } of items) {
    if (setMark) counts.set(setMark, (counts.get(setMark) ?? 0) + 1)
  }
  return counts
}

export function equipmentSetProgress(relicary: Relicary, wearer: GearWearer) {
  return countGearSets(equippedFor(relicary, wearer))
}

export function equipmentSetEffects(relicary: Relicary, wearer: GearWearer): SetCombatEffects {
  const result: SetCombatEffects = {}
  for (const [id, count] of equipmentSetProgress(relicary, wearer)) {
    const { six, eight } = balance.equipment.collections.sets[id]
    const add = (bonuses: typeof six) => {
      for (const { effect, amount } of bonuses) result[effect] = (result[effect] ?? 0) + amount
    }
    if (count >= 6) add(six)
    if (count >= 8) add(eight)
  }
  return result
}

export function setStatAmount(stat: keyof typeof balance.equipment.percentScaling | RelicAttribute, amount: number, level: number): number {
  return isEquipmentRate(stat) ? amount : Math.round(amount * (1 + balance.equipment.collections.flatPerLevel * (level - 1)))
}

export function gearBonuses(relicary: Relicary, wearer: GearWearer) {
  const values = equippedFor(relicary, wearer)
  const result = { hp: 0, power: 0, defense: 0, precision: 0, resistance: 0, affinity: 0, criticalChance: 0, damageReduction: 0, speedBonus: 0 }
  for (const item of values) {
    const bonus = relicBonuses(item)
    for (const key of Object.keys(result) as (keyof typeof result)[]) result[key] += bonus[key]
  }
  for (const set of resonantSets(values)) {
    const { rate, amount } = relicSetBonuses[set]!
    result[rate] += amount
  }
  for (const [id, count] of countGearSets(values)) {
    const { two, four } = balance.equipment.collections.sets[id]
    if (count >= 2) for (const { stat, amount } of two) result[stat] += setStatAmount(stat, amount, wearer.level)
    if (count >= 4) for (const { stat, amount } of four) result[stat] += setStatAmount(stat, amount, wearer.level)
  }
  for (const key of equipmentRateKeys) result[key] = Math.min(balance.equipment.percentScaling[key].totalCap, result[key])
  for (const key of relicAttributes) result[key] = Math.round(result[key])
  return result
}

export function toggleGlyph(relicary: Relicary, glyph: GlyphId, remove: boolean): Relicary {
  const index = relicary.glyphs.lastIndexOf(glyph)
  if (remove) return { ...relicary, glyphs: relicary.glyphs.filter((_, position) => position !== index) }
  const used = relicary.glyphs.filter((entry) => entry === glyph).length
  if (relicary.glyphs.length >= 3 || used >= (relicary.stock[glyph] ?? 0)) throw new Error('Glifo ou encaixe indisponível.')
  return { ...relicary, glyphs: [...relicary.glyphs, glyph] }
}

export function glyphFamily(relicary: Relicary): Lineage | null {
  if (relicary.glyphs.length !== 3) return null
  if (relicary.glyphs.every((glyph) => glyph === 'glyph-pest')) return 'pest'
  return relicary.glyphs.every((glyph) => glyph === 'glyph-void') ? 'void' : null
}

export function chooseLineage(relicary: Relicary, lineage: Lineage): Relicary {
  if (relicary.unlockedLineages.includes(lineage)) return { ...relicary, lineage }
  const paid = addStock(relicary, { [`core-${lineage}`]: -1, 'curse-core': -1 })
  return { ...paid, lineage, unlockedLineages: [...paid.unlockedLineages, lineage] }
}

export function trainMastery(relicary: Relicary, id: string): Relicary {
  const entry = relicary.mastery[id] ?? { level: 1 }
  if (entry.level >= enhancement.mastery.maxRank) throw new Error('Maestria máxima.')
  return {
    ...addStock(relicary, { ash: -entry.level * enhancement.mastery.ashPerCurrentRank }),
    mastery: { ...relicary.mastery, [id]: { ...entry, level: entry.level + 1 } },
  }
}

export function chooseMastery(relicary: Relicary, id: string, milestone: 5 | 10, path: MasteryPath): Relicary {
  const entry = relicary.mastery[id] ?? { level: 1 }
  if (entry.level < milestone) throw new Error(`A maestria precisa chegar ao nível ${milestone}.`)
  return { ...relicary, mastery: { ...relicary.mastery, [id]: { ...entry, [milestone]: path } } }
}

export function stockContents(relicary: Relicary) {
  return (Object.keys(stock) as StockId[]).flatMap((id) => {
    const amount = relicary.stock[id] ?? 0
    return amount ? [{ id, amount }] : []
  })
}
