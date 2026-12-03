import { expect, it } from 'vitest'
import { balance } from '../src/content/balance'
import { rarities } from '../src/content/rarities'
import { recruitsRelics } from '../src/content/relics'
import { initiative, playerAction, startBattle } from '../src/domain/battle'
import { combatPowerFor } from '../src/domain/combat-power'
import { equipmentBonuses, equipmentDetails, gemSlotsFor, rarityFor } from '../src/domain/equipment-scaling'
import { xpAtLevel } from '../src/domain/experience'
import { attributesFor, decodeProfile, equip, newProfile, settleAttempt, startAttempt } from '../src/domain/profile'
import { activeGearSets, addRelic, attuneRelic, dismantleSelection, isRelicary, newRelicary, organizeRelics, type Relic } from '../src/domain/relicary'

it('aplica nível, raridade, tier e refino aos planos e soma as gemas depois', () => {
  const item: Relic = { ...addRelic(newRelicary(), 'gate-insignia', 'drop-1', 'gate').relics[0]!,
    grade: 2, refine: 5, pins: ['pin-power'], edition: { source: 'gate', level: 10 } }
  const expected = Math.round(5 * (1 + 0.06 * 9) * 1.15 * 1.14 * 1.08 ** 5)
  expect(equipmentBonuses(item).power).toBe(expected + 3)
  expect(equipmentBonuses(JSON.parse(JSON.stringify(item)))).toEqual(equipmentBonuses(item))
  const maxed = { ...item, grade: 3, refine: 10, edition: { ...item.edition!, level: 100 } }
  expect(equipmentBonuses(maxed).power).toBe(5 * balance.equipment.flatScaling.maxMultiplier + 3)
  expect(equipmentBonuses(maxed).hp).toBe(0)
})

it('preserva peças antigas com grau, refino, gemas e poder do save', () => {
  const hero = newProfile('Iara', 'warrior', 'feminine')
  const bag = addRelic(hero.relicary, 'gate-insignia')
  const legacy = { ...bag.relics[0]!, grade: 2, refine: 3, pins: ['pin-power'] as const }
  const equipped = equip({ ...hero, relicary: { ...bag, relics: [{ ...legacy, pins: [...legacy.pins] }] } }, legacy.key)
  const restored = decodeProfile(JSON.parse(JSON.stringify(equipped)))!
  const saved = restored.relicary.relics[0]!
  expect(saved.edition).toBeUndefined()
  expect(equipmentBonuses(saved)).toMatchObject({ hp: 6, power: 16, defense: 7, criticalChance: 0 })
  expect(combatPowerFor(restored)).toBe(combatPowerFor(equipped))
})

it('resolve uma ficha completa para cada modelo e mantém a origem de recompensas reais', () => {
  for (const id of Object.keys(recruitsRelics) as (keyof typeof recruitsRelics)[]) {
    const equipment = equipmentDetails(addRelic(newRelicary(), id, 'test-drop', 'test').relics[0]!)
    expect(equipment).toMatchObject({ key: 'test-drop', requiredLevel: 1, tier: { id: 1, name: 'Recruta' }, strengthening: 0, source: 'test' })
    expect(equipment.gemSlots).toBe(recruitsRelics[id].rarity === 'Raro' ? 3 : 2)
    expect(equipment.recipe?.outputId).toBe(id)
    expect(equipment.saleValue).toBeGreaterThan(0)
    expect(equipment.slots.length).toBeGreaterThan(0)
    expect(equipment.classes).toHaveLength(3)
  }

  const active = startAttempt({ ...newProfile('Iara', 'warrior', 'feminine'), completed: ['ruins', 'gate'] }, 'watch', 42)
  const won = settleAttempt(active, active.pending!, 'victory', 1)
  expect(won.relicary.relics).toMatchObject([
    { key: 'exp-1', id: 'veil-edge', edition: { source: 'watch', level: 2 } },
    { key: 'ember-loop', edition: { source: 'watch', level: 2 } },
  ])
  expect(settleAttempt(won, active.pending!, 'victory', 1)).toBe(won)
})

it('distingue as sete raridades sem inverter todas as comparações de qualidade', () => {
  const bag = rarities.reduce((bag, rarity, index) => addRelic(bag, 'veil-edge', `item-${index}`, 'test', rarity), newRelicary())
  expect(bag.relics.map((item) => equipmentBonuses(item).power)).toEqual([6, 7, 8, 10, 12, 15, 18])
  expect(bag.relics.map(gemSlotsFor)).toEqual([2, 2, 3, 3, 4, 4, 5])
  expect(organizeRelics(bag).relics.map(rarityFor)).toEqual([...rarities].reverse())
  expect(dismantleSelection(bag).map(rarityFor)).toEqual(['Comum', 'Incomum'])
  const refinedCommon = { ...bag.relics[0]!, grade: 3, refine: 10, pins: ['pin-power' as const] }
  const hero = newProfile('Iara', 'warrior', 'feminine')
  const equipRating = (item: Relic) => combatPowerFor(equip({ ...hero, relicary: { ...bag, relics: [item] } }, item.key))
  expect(equipRating(refinedCommon)).toBeGreaterThan(equipRating(bag.relics[6]!))
})

it('salva uma sintonia por peça e aplica ressonância apenas com dois modelos distintos', () => {
  const hero = newProfile('Iara', 'warrior', 'feminine')
  hero.recruits = [{ id: 'sentry', slot: 0, level: 1 }]
  const wearer = { owner: 'hero', classId: 'warrior', level: 1 } as const
  let relicary = addRelic(hero.relicary, 'ember-loop', 'lead-ring', 'test', 'Lendário')
  relicary = addRelic(relicary, 'ember-loop', 'other-ring', 'test')
  relicary = addRelic(relicary, 'ash-mantle', 'mantle', 'test')
  expect(() => attuneRelic(relicary, 'other-ring', 'criticalChance')).toThrow('épica')
  relicary = attuneRelic(attuneRelic(relicary, 'lead-ring', 'criticalChance'), 'lead-ring', 'damageReduction')
  const bothRings = equip(equip({ ...hero, relicary }, 'lead-ring'), 'other-ring')
  expect(activeGearSets(bothRings.relicary, wearer)).toEqual([])
  const set = equip(bothRings, 'mantle')
  const loaded = decodeProfile(JSON.parse(JSON.stringify(set)))!
  expect(loaded.relicary.relics[0]?.edition).toMatchObject({ rarity: 'Lendário', attunement: 'damageReduction' })
  expect(activeGearSets(loaded.relicary, wearer)).toEqual(['vigilia'])
  expect(attributesFor(loaded).criticalChance).toBe(0)
  expect(attributesFor(loaded).damageReduction).toBeCloseTo(0.037)
  expect(attributesFor(loaded).speedBonus).toBeCloseTo(0.065)
  expect(activeGearSets(equip(loaded, 'lead-ring', 'sentry').relicary, wearer)).toEqual([])
})

it('aplica requisitos tanto a heróis como a tropas e vincula raras no primeiro equipamento', () => {
  const hero = newProfile('Iara', 'warrior', 'feminine')
  const bag = addRelic(addRelic(hero.relicary, 'ember-loop', 'first', 'watch'), 'veil-rosary', 'second', 'core')
  const profile = { ...hero, relicary: bag, recruits: [{ id: 'sentry' as const, slot: 0, level: 1 }] }
  expect(() => equip(profile, 'first')).toThrow('Requer nível 2')
  expect(() => equip(profile, 'first', 'sentry')).toThrow('Requer nível 2')
  const high = { ...profile, hero: { ...profile.hero, xp: xpAtLevel(3) } }
  const bound = equip(high, 'second')
  expect(bound.relicary.relics[1]?.edition?.boundTo).toBe('hero')
  expect(isRelicary(bound.relicary)).toBe(true)
  expect(() => equip(bound, 'second', 'sentry')).toThrow('vinculada a outro portador')
  expect(attributesFor({ ...bound, hero: { ...bound.hero, xp: 0 } }).damageReduction).toBe(0)
  expect(isRelicary({ ...bag, relics: [{ ...bag.relics[0], edition: { source: 'inválida', level: 2 } }] })).toBe(false)
})

it('limita a curva percentual sem reutilizar o multiplicador plano e passa o bônus ao combate', () => {
  const item = addRelic(newRelicary(), 'ash-mantle', 'high', 'observatory').relics[0]!
  const maxed = { ...item, grade: 3, refine: 10, edition: { ...item.edition!, level: 100 } }
  expect(equipmentBonuses(maxed).damageReduction).toBe(0.045)
  const hero = newProfile('Iara', 'archer', 'feminine')
  const ready = equip({ ...hero, hero: { ...hero.hero, xp: xpAtLevel(100) }, relicary: { ...hero.relicary, relics: [maxed] } }, 'high')
  expect(startBattle(startAttempt(ready, 'ruins', 1)).units[0]?.damageReduction).toBe(0.045)
  const first = startBattle(startAttempt(hero, 'ruins', 2243))
  const hit = (battle: ReturnType<typeof startBattle>) => playerAction(battle, 'shot', 'crawler').events.find((event) => event.kind === 'damage')!.amount!
  const critical = { ...first, units: first.units.map((unit) => unit.id === 'hero' ? { ...unit, criticalChance: 0.012 } : unit) }
  expect(hit(critical)).toBeGreaterThan(hit(first))
  const mitigation = { ...first, units: first.units.map((unit) => unit.id === 'crawler' ? { ...unit, damageReduction: 0.14 } : unit) }
  expect(hit(mitigation)).toBe(Math.round(hit(first) * 0.86))
  const leader = { ...first, units: first.units.map((unit) => unit.id === 'hero' ? { ...unit, speedBonus: 0.18 } : unit) }
  expect(initiative(first)[0]?.id).toBe('wisp')
  expect(initiative(leader)[0]?.id).toBe('guide')
})
