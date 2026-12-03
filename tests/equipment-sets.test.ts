import { expect, it } from 'vitest'
import { balance, parseBalanceConfig } from '../src/content/balance'
import { equipmentSetIds, type EquipmentSetId } from '../src/content/equipment-sets'
import { equipmentTiers, tierExtraPieces } from '../src/content/equipment-tiers'
import { advanceBattle, playerAction, shieldOf, startBattle } from '../src/domain/battle'
import { craftRelic, craftingDetails } from '../src/domain/crafting'
import { xpAtLevel } from '../src/domain/experience'
import { attributesFor, decodeProfile, equip, heroGearWearer, newProfile, startAttempt, type Profile } from '../src/domain/profile'
import { activeGearSets, addRelic, addStock, equipmentSetEffects, equipmentSetProgress, lockRelic, markRelicSet } from '../src/domain/relicary'

const pieces = ['veil-edge', 'ash-mantle', 'dawn-brooch', 'ember-loop', 'hollow-loop', 'gate-insignia', 'tier-1-gloves', 'tier-1-boots'] as const

function equipment(marks: EquipmentSetId[] = []): Profile {
  const hero = newProfile('Iara', 'warrior', 'feminine')
  let profile: Profile = { ...hero, hero: { ...hero.hero, xp: xpAtLevel(2) }, completed: ['ruins', 'gate'], gold: 150 }
  pieces.forEach((id, index) => {
    const bag = addRelic(profile.relicary, id, id, 'test')
    profile = equip({ ...profile, relicary: marks[index] ? markRelicSet(bag, id, marks[index]) : bag }, id)
  })
  return profile
}

function fullSet(id: EquipmentSetId) {
  return equipment(pieces.map(() => id))
}

function fight(id: EquipmentSetId) {
  const battle = startBattle(startAttempt(fullSet(id), 'drill', 0))
  battle.units = battle.units.map((unit) => unit.team === 'enemies' ? { ...unit, hp: 100, maxHp: 300 } : unit)
  return battle
}

const hit = (result: ReturnType<typeof playerAction>) => result.events.find(({ kind }) => kind === 'damage')!.amount!

it('libera os quatro patamares e permite 4+4, 6+2 e 2+2+2+2 no mesmo equipamento', () => {
  const neutral = attributesFor(equipment())
  const hybrid = equipment([...Array<EquipmentSetId>(4).fill('rupture'), ...Array<EquipmentSetId>(4).fill('sentinel')])
  expect(attributesFor(hybrid)).toMatchObject({ power: neutral.power + 3, hp: neutral.hp + 12, defense: neutral.defense + 3, precision: neutral.precision + 4 })
  expect(equipmentSetEffects(hybrid.relicary, heroGearWearer(hybrid.hero))).toEqual({})
  const six = equipment([...Array<EquipmentSetId>(6).fill('ritual'), 'tempo', 'tempo'])
  expect(equipmentSetEffects(six.relicary, heroGearWearer(six.hero))).toEqual({ debuffRounds: 1 })
  const diverse = equipment(['rupture', 'rupture', 'sentinel', 'sentinel', 'tempo', 'tempo', 'hunter', 'hunter'])
  expect([...equipmentSetProgress(diverse.relicary, heroGearWearer(diverse.hero)).values()]).toEqual([2, 2, 2, 2])
  for (const id of equipmentSetIds) {
    const profile = fullSet(id)
    expect(equipmentSetProgress(profile.relicary, heroGearWearer(profile.hero)).get(id)).toBe(8)
    expect(Object.keys(equipmentSetEffects(profile.relicary, heroGearWearer(profile.hero))).length).toBeGreaterThanOrEqual(2)
  }
})

it('conta somente peças elegíveis, mantém save legado e deixa restaurar a ressonância anterior', () => {
  let profile = equipment()
  const bag = addRelic(profile.relicary, 'ember-loop', 'legend', 'test', 'Lendário')
  profile = equip({ ...profile, relicary: bag }, 'legend', 'ringLeft')
  const wearer = heroGearWearer(profile.hero)
  expect(activeGearSets(profile.relicary, wearer)).toContain('vigilia')
  const marked = markRelicSet(profile.relicary, 'legend', 'tempo')
  expect(activeGearSets(marked, wearer)).not.toContain('vigilia')
  const restored = decodeProfile(JSON.parse(JSON.stringify({ ...profile, relicary: marked })))!
  expect(equipmentSetProgress(restored.relicary, wearer).get('tempo')).toBe(1)
  expect(equipmentSetProgress(restored.relicary, { ...wearer, level: 1 }).get('tempo')).toBe(1)
  expect(equipmentSetProgress(restored.relicary, { owner: 'sentry', level: 2 }).size).toBe(0)
  const highTier = addRelic(marked, 'tier-5-weapon', 'high-level', 'test')
  const flagged = markRelicSet(highTier, 'high-level', 'tempo')
  expect(equipmentSetProgress({ ...flagged, slots: { ...flagged.slots, weapon: 'high-level' } }, wearer).get('tempo')).toBe(1)
  expect(activeGearSets(markRelicSet(marked, 'legend', undefined), wearer)).toContain('vigilia')
  expect(() => markRelicSet(lockRelic(marked, 'legend'), 'legend', undefined)).toThrow('Desbloqueie')
})

it('forja luvas e botas no T1 e dá acesso a todos os oito slots nas famílias avançadas', () => {
  const hero = { ...newProfile('Iara', 'warrior', 'feminine'), completed: ['ruins' as const], gold: 40 }
  const stocked = { ...hero, relicary: addStock(hero.relicary, { ash: 40, ichor: 10 }) }
  const made = craftRelic(craftRelic(stocked, 'tier-1-gloves'), 'tier-1-boots')
  const equipped = made.relicary.relics.reduce((profile, item) => equip(profile, item.key), made)
  expect(Object.keys(equipped.relicary.slots)).toEqual(['gloves', 'boots'])
  for (const tier of equipmentTiers.slice(1)) {
    const extra = tierExtraPieces(tier.id)
    expect(extra).toHaveLength(6)
    for (const { id } of extra) expect(craftingDetails(hero, id)).toMatchObject({ level: tier.minLevel, tier: { id: tier.id }, recipe: { outputId: id } })
  }
})

it('aplica efeitos de ataque, crítico e ritual nas condições corretas', () => {
  const target = 'drill-enemy-0'
  const offensive = fight('rupture')
  const high = { ...offensive, energy: 100 }
  expect(hit(playerAction(high, 'charge', target))).toBeGreaterThan(hit(playerAction({ ...high, setEffects: {} }, 'charge', target)))
  const hybrid = fight('twilight')
  expect(shieldOf(hybrid.units[0]!)).toBeGreaterThan(0)
  expect(hit(playerAction(hybrid, 'strike', target))).toBeGreaterThan(hit(playerAction({ ...hybrid, setEffects: {} }, 'strike', target)))
  const critical = fight('hunter')
  critical.units[0]!.precision = 1000
  const crit = playerAction(critical, 'strike', target)
  const ordinarySet = playerAction({ ...critical, setEffects: {} }, 'strike', target)
  expect(hit(crit)).toBeGreaterThan(hit(ordinarySet))
  expect(crit.state.energy - ordinarySet.state.energy).toBe(4)
  const ritual = { ...fight('ritual'), energy: 100 }
  ritual.units.find(({ id }) => id === target)!.hp = 200
  const oath = playerAction(ritual, 'charge', target, true)
  const baseline = playerAction({ ...ritual, setEffects: {} }, 'charge', target, true)
  const weakness = (outcome: typeof oath) => outcome.state.units.find(({ id }) => id === target)?.effects.find(({ kind }) => kind === 'weakened')?.rounds
  expect(weakness(oath)).toBe(weakness(baseline)! + 1)
  expect(hit(oath)).toBeGreaterThan(hit(baseline))
})

it('protege com escudo e guarda, fortalece suporte e respeita o teto de recurso', () => {
  const guard = fight('sentinel')
  const hero = guard.units[0]!
  expect(shieldOf(hero)).toBe(Math.round(hero.maxHp * 0.12))
  hero.hp = Math.floor(hero.maxHp * 0.3)
  hero.effects = []
  guard.units = [hero, { ...guard.units.find(({ id }) => id === 'drill-enemy-0')!, power: 42 }]
  const phase = { ...guard, phase: 'resolution' as const, queue: ['drill-enemy-0'] }
  expect(hit(advanceBattle(phase))).toBeLessThan(hit(advanceBattle({ ...phase, setEffects: {} })))
  const support = fight('ward')
  const ally = support.units.find(({ team, id }) => team === 'allies' && id !== 'hero')!
  const wall = playerAction(support, 'wall', ally.id)
  expect(shieldOf(wall.state.units.find(({ id }) => id === ally.id)!)).toBe(36)
  ally.hp = 30
  const healed = advanceBattle({ ...support, phase: 'resolution', queue: [] })
  expect(healed.events).toContainEqual(expect.objectContaining({ kind: 'heal', target: ally.id, amount: 2 }))
  const speed = fight('tempo')
  expect(speed.energy).toBe(balance.combat.resources.energyInitial + 8)
  expect(advanceBattle({ ...speed, phase: 'resolution', queue: [], energy: 0 }).state.energy).toBe(8)
  expect(advanceBattle({ ...speed, phase: 'resolution', queue: [], energy: 98 }).state.energy).toBe(balance.combat.resources.energyCap)
})

it('valida os limites dos bônus de conjunto', () => {
  const collections = balance.equipment.collections
  const change = (amount: number) => ({
    ...balance, equipment: { ...balance.equipment, collections: { ...collections, sets: {
      ...collections.sets, hunter: { ...collections.sets.hunter, eight: [{ effect: 'criticalEnergy', amount }] },
    } } },
  })
  expect(() => parseBalanceConfig(change(11))).toThrow('equipment.collections.sets.hunter')
  expect(() => parseBalanceConfig(change(2.5))).toThrow('equipment.collections.sets.hunter')
})
