import { transferEquipment } from '../src/domain/equipment-migration'
import { strengthenRelic } from '../src/domain/strengthening'
import 'fake-indexeddb/auto'
import { expect, it } from 'vitest'
import { combatPowerFor } from '../src/domain/combat-power'
import { craftRelic, craftingDetails } from '../src/domain/crafting'
import { commissionOffers, fulfillCommission } from '../src/domain/commissions'
import { xpAtLevel } from '../src/domain/experience'
import { attributesFor, decodeProfile, equip, expandRelicary, newProfile, settleAttempt, startAttempt } from '../src/domain/profile'
import { addRelic, addStock, chooseLineage, chooseMastery, createRelic, dismantleRelic, dismantleRelics, dismantleSelection, equipRelic, glyphFamily, gradeRelic, lockRelic, newRelicary, organizeRelics, relicSpace, removePin, setPin, stockContents, toggleGlyph, trainMastery } from '../src/domain/relicary'
import { SaveRepository } from '../src/persistence/save'

it('preenche o segundo anel livre no equipar rápido e mantém a posição de uma peça já equipada', () => {
  const profile = newProfile('Ana', 'warrior', 'feminine')
  const bag = addRelic(addRelic(profile.relicary, 'ember-loop'), 'hollow-loop')
  const withFirst = equip({ ...profile, relicary: bag }, 'ember-loop')
  const withBoth = equip(withFirst, 'hollow-loop')
  expect(withBoth.relicary.slots).toEqual({ ringLeft: 'ember-loop', ringRight: 'hollow-loop' })
  expect(equip(withBoth, 'hollow-loop')).toBe(withBoth)
})

it('soma apenas itens equipados e aumenta o poder total com melhorias defensivas', () => {
  const profile = newProfile('Ana', 'warrior', 'feminine')
  let relicary = addStock(profile.relicary, { ash: 2, ichor: 1 })
  relicary = addRelic(addRelic(addRelic(relicary, 'dawn-brooch'), 'veil-rosary'), 'ash-mantle')
  const attributes = () => attributesFor({ ...profile, relicary })

  const rating = () => combatPowerFor({ ...profile, relicary })
  const base = rating()
  relicary = equipRelic(relicary, 'dawn-brooch', 'rosary')
  expect(rating()).toBe(base + 65)
  expect(attributes().power).toBe(28)

  relicary = equipRelic(relicary, 'veil-rosary', 'rosary')
  expect(rating()).toBe(base + 66)
  expect(attributes().power).toBe(25)

  relicary = equipRelic(relicary, 'ash-mantle', 'mantle')
  expect(rating()).toBe(base + 124)
  relicary = strengthenRelic({ ...profile, gold: 10, relicary }, 'ash-mantle', () => 0).profile.relicary
  expect(rating()).toBeGreaterThan(base + 124)
})

it('refina, transfere, eleva o grau, encaixa e devolve o Prego', () => {
  const owner = { ...newProfile('Ana', 'warrior', 'feminine'), completed: ['ruins' as const], gold: 10 }
  let bag = addStock(newRelicary(), { ash: 20, ichor: 6, graft: 1, 'pin-power': 1, 'curse-core': 1 })
  bag = addRelic(addRelic(bag, 'dawn-brooch'), 'gate-insignia')
  bag = strengthenRelic({ ...owner, relicary: bag }, 'dawn-brooch', () => 0).profile.relicary
  bag = transferEquipment({ ...owner, relicary: bag }, 'dawn-brooch', 'gate-insignia').relicary
  expect(bag.relics.map((entry) => entry.refine)).toEqual([0, 1])
  expect(bag.stock.graft).toBeUndefined()
  bag = gradeRelic(bag, 'gate-insignia')
  bag = equipRelic(setPin(bag, 'gate-insignia', 'pin-power'), 'gate-insignia', 'talisman')
  const profile = { ...newProfile('Ana', 'warrior', 'feminine'), relicary: bag }
  expect(attributesFor(profile).power).toBe(25 + 10 + 1 + 3)
  expect(removePin(bag, 'gate-insignia', 0).stock['pin-power']).toBe(1)
})

it('protege peças equipadas, bloqueadas e raras e mantém a quantidade total de suprimentos', () => {
  let bag = addStock(newRelicary(), { ash: 1000 })
  for (const id of ['dawn-brooch', 'gate-insignia', 'abyss-heart', 'ember-loop'] as const) bag = addRelic(bag, id)
  bag = lockRelic(equipRelic(bag, 'dawn-brooch', 'rosary'), 'gate-insignia')
  expect(dismantleSelection(bag).map((entry) => entry.id)).toEqual(['ember-loop'])
  expect(dismantleRelics(bag).relics).toHaveLength(3)
  expect(organizeRelics(bag).relics[0]?.id).toBe('abyss-heart')
  expect(stockContents(bag)).toEqual([{ id: 'ash', amount: 1000 }])
})

it('mantém as peças da reserva em ordem de chegada mesmo com loot, organização, desmonte e expansão', () => {
  const blank = newProfile('Ana', 'warrior', 'feminine')
  const { capacity } = blank.relicary
  const relics = Array.from({ length: capacity }, (_, index) => createRelic('veil-edge', `slot-${index}`))
  const filled = equip({ ...blank, relicary: { ...blank.relicary, relics } }, 'slot-1')
  const attempt = startAttempt(filled, 'ruins', 9)
  const won = settleAttempt(attempt, attempt.pending!, 'victory', 1_000_000)
  expect(relicSpace(won.relicary)).toEqual({ used: capacity, free: 0, reserved: 1 })
  const oldest = won.relicary.relics[capacity]!
  expect(oldest.id).toBe('dawn-brooch')
  const bag = addRelic(won.relicary, 'tier-10-weapon', 'reliquia-t10', 'dungeon', 'Divino')
  const organized = organizeRelics(bag)
  expect(organized.relics.slice(capacity).map(({ key }) => key)).toEqual([oldest.key, 'reliquia-t10'])
  expect(organized.slots.weapon).toBe('slot-1')
  expect(() => equipRelic(organized, oldest.key, 'rosary')).toThrow('reserva')
  const freed = dismantleRelic(organized, 'slot-0')
  expect(relicSpace(freed).reserved).toBe(1)
  expect(equipRelic(freed, oldest.key, 'rosary').slots.rosary).toBe(oldest.key)
  const expanded = expandRelicary({ ...won, relicary: freed })
  expect(relicSpace(expanded.relicary).reserved).toBe(0)
  expect(decodeProfile(JSON.parse(JSON.stringify(expanded)))?.relicary.relics).toEqual(expanded.relicary.relics)
})

it('usa o mesmo espaço de relíquias na Forja e nas encomendas com o estoque abastecido', () => {
  const blank = newProfile('Ana', 'warrior', 'feminine')
  const { capacity } = blank.relicary
  const relics = Array.from({ length: capacity - 1 }, (_, index) => createRelic('veil-edge', `slot-${index}`))
  const profile = { ...blank, gold: 100, completed: ['ruins', 'gate'] as const, hero: { ...blank.hero, xp: xpAtLevel(10) },
    campaign: { ...blank.campaign, dungeons: { '2:normal': { clears: 1, stars: 3 } } },
    relicary: { ...blank.relicary, relics, stock: { ash: 125_000, ichor: 500, 'dungeon-2-seal': 32 } } }
  const filled = { ...profile, completed: [...profile.completed] }
  expect(relicSpace(filled.relicary).free).toBe(1)
  expect(craftingDetails(filled, 'dawn-brooch').restriction).toBeUndefined()
  expect(commissionOffers(filled, 2, 'normal').find(({ id }) => id === 'tier-2-weapon')?.restriction).toBeUndefined()
  const crafted = craftRelic(filled, 'dawn-brooch')
  expect(relicSpace(crafted.relicary).free).toBe(0)
  expect(() => fulfillCommission(crafted, 2, 'normal', 'tier-2-weapon')).toThrow('Libere espaço')
  const commissioned = fulfillCommission(filled, 2, 'normal', 'tier-2-weapon')
  expect(() => craftRelic(commissioned, 'dawn-brooch')).toThrow('Libere espaço')
  expect(commissioned.relicary.stock.ash).toBe(125_000)
  expect(commissioned.relicary.relics.at(-1)?.edition).toMatchObject({ source: 'commission', level: 10 })
})

it('persiste bônus de glifos e troca de ramificação sem perda de maestria', async () => {
  let bag = addStock(newRelicary(), { 'glyph-pest': 3, ash: 45, 'core-pest': 1, 'curse-core': 1 })
  for (let i = 0; i < 3; i++) bag = toggleGlyph(bag, 'glyph-pest', false)
  expect(glyphFamily(bag)).toBe('pest')
  for (let i = 1; i < 10; i++) bag = trainMastery(bag, 'strike')
  bag = chooseMastery(chooseMastery(chooseMastery(bag, 'strike', 5, 'safe'), 'strike', 5, 'oath'), 'strike', 10, 'safe')
  bag = chooseLineage(bag, 'pest')
  const repository = await SaveRepository.open()
  try {
    await repository.commit(null, () => ({ ...newProfile('Alda', 'warrior', 'feminine'), relicary: bag }))
    const reloaded = (await repository.load())!
    expect(glyphFamily(reloaded.relicary)).toBe('pest')
    expect(reloaded.relicary.lineage).toBe('pest')
    expect(reloaded.relicary.mastery.strike).toEqual({ level: 10, 5: 'oath', 10: 'safe' })
  } finally {
    repository.close()
  }
})
