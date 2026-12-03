import 'fake-indexeddb/auto'
import { expect, it } from 'vitest'
import { balance, parseBalanceConfig } from '../src/content/balance'
import { evolutionDetails, evolveEquipment, transferDetails, transferEquipment } from '../src/domain/equipment-migration'
import { equipmentBonuses } from '../src/domain/equipment-scaling'
import { xpAtLevel } from '../src/domain/experience'
import { decodeProfile, equip, newProfile, startAttempt } from '../src/domain/profile'
import { addRelic, addStock, removePin, type Relic } from '../src/domain/relicary'
import { SaveRepository } from '../src/persistence/save'

function ready(level = 50) {
  const hero = newProfile('Iara', 'warrior', 'feminine')
  const relicary = addStock(addRelic(addRelic(hero.relicary, 'tier-4-weapon', 'origin', 'craft', 'Lendário'),
    'tier-5-weapon', 'target', 'test', 'Épico'), { graft: 4, 'tier-5-residue': 6, 'tier-6-residue': 6 })
  const base = relicary.relics[0]!
  const origin: Relic = {
    ...base, refine: 8, strengtheningStart: 0, strengtheningFailures: 1, grade: 3, ascended: true,
    refinedAttribute: 'power', enchantment: 'damageReduction', pins: ['pin-power', 'pin-life'],
    edition: { ...base.edition!, attunement: 'speedBonus', recipeId: 'forge-signature' },
  }
  const target = relicary.relics[1]!
  return equip({
    ...hero, hero: { ...hero.hero, xp: xpAtLevel(level) }, completed: ['ruins'], gold: 200,
    relicary: { ...relicary, relics: [origin, target] },
  }, origin.key)
}

it('evolui a mesma arma de T4 para T5 e T6 preservando as melhorias', () => {
  const profile = ready()
  const item = profile.relicary.relics[0]!
  const preview = evolutionDetails(profile, item)!
  expect(preview.restriction).toBeUndefined()
  expect(preview.next).toMatchObject({
    key: item.key, id: 'tier-5-weapon', refine: 8, strengtheningStart: 0, grade: 3, ascended: true,
    refinedAttribute: 'power', enchantment: 'damageReduction', pins: ['pin-power', 'pin-life'],
    edition: { source: 'evolution', level: 40, rarity: 'Lendário', attunement: 'speedBonus' },
  })
  expect(preview.next.edition?.recipeId).toBeUndefined()
  expect(preview.next.strengtheningFailures).toBeUndefined()
  expect(equipmentBonuses(preview.next).power).toBeGreaterThan(equipmentBonuses(item).power)
  const first = evolveEquipment(profile, item.key, item.id)
  expect(first.gold).toBe(160)
  expect(first.relicary.stock).toEqual({ graft: 3, 'tier-6-residue': 6 })
  expect(first.relicary.slots.weapon).toBe(item.key)
  expect(first.relicary.relics).toEqual([preview.next, profile.relicary.relics[1]])
  expect(() => evolveEquipment(first, item.key, item.id)).toThrow('já mudou')
  const second = evolveEquipment(first, item.key, preview.next.id)
  expect(decodeProfile(JSON.parse(JSON.stringify(second)))?.relicary.relics[0]).toMatchObject({
    id: 'tier-6-weapon', edition: { level: 50 }, refine: 8, grade: 3, pins: ['pin-power', 'pin-life'],
  })
  expect(second.gold).toBe(115)
})

it('protege o tier final e exige nível, requisitos e recursos antes de alterar a peça', () => {
  const profile = ready(39)
  const item = profile.relicary.relics[0]!
  expect(() => evolveEquipment(profile, item.key, item.id)).toThrow('nível 40')
  const sufficient = ready()
  expect(() => evolveEquipment({ ...sufficient, gold: 0 }, item.key, item.id)).toThrow('insuficientes')
  expect(() => evolveEquipment(startAttempt({ ...sufficient, completed: [] }, 'ruins', 0), item.key, item.id)).toThrow('na base')
  expect(evolutionDetails(sufficient, { ...item, locked: true })?.restriction).toMatch(/Desbloqueie/)
  expect(evolutionDetails(sufficient, { ...item, grade: 2, refine: 4 })?.restriction).toMatch(/grau 3.*\+5/)
  expect(evolutionDetails(sufficient, { ...item, id: 'tier-10-weapon' })).toBeUndefined()
  expect(evolutionDetails(sufficient, { ...item, id: 'veil-edge' })).toBeUndefined()
  expect(evolutionDetails(sufficient, { ...item, id: 'tier-4-armor', refinedAttribute: 'hp' })?.next.id).toBe('tier-5-armor')
})

it('move o fortalecimento uma vez, sem criar itens, recursos ou permitir regressão de tier', () => {
  const profile = ready()
  const first = transferEquipment(profile, 'origin', 'target')
  const [source, target] = first.relicary.relics
  expect(source).toMatchObject({ refine: 0, grade: 3, pins: ['pin-power', 'pin-life'], enchantment: 'damageReduction' })
  expect(source?.strengtheningFailures).toBeUndefined()
  expect(target).toMatchObject({ refine: 8, grade: 1, strengtheningStart: 0, pins: [] })
  expect(first.relicary.stock).toEqual({ graft: 3, 'tier-5-residue': 6, 'tier-6-residue': 6 })
  expect(first.gold).toBe(profile.gold)
  expect(() => transferEquipment(first, 'origin', 'target')).toThrow('melhoria transferível')
  expect(() => transferEquipment(first, 'target', 'origin')).toThrow('tier superior')
  expect(() => transferEquipment(profile, 'origin', 'origin')).toThrow('outra peça')
  const removed = removePin(first.relicary, 'origin', 0)
  expect(removed.stock['pin-power']).toBe(1)
})

it('valida conflitos e cada campo configurável de migração', () => {
  const profile = ready()
  const [from, to] = profile.relicary.relics as [Relic, Relic]
  const rules = {
    ...balance.enhancement.transfer,
    preserve: { strengthening: true, grade: true, gems: true, polishedAttribute: true, enchantment: true, attunement: true },
  }
  const plan = transferDetails(profile, from, to, rules)
  expect(plan.restriction).toBeUndefined()
  expect(plan.origin).toMatchObject({ refine: 0, grade: 1, pins: [], refinedAttribute: undefined, enchantment: undefined, edition: { attunement: undefined } })
  expect(plan.destination).toMatchObject({ refine: 8, grade: 3, pins: from.pins, refinedAttribute: 'power', enchantment: 'damageReduction', edition: { attunement: 'speedBonus' } })
  expect(transferDetails(profile, from, { ...to, refine: 2 }, rules).restriction).toMatch(/mesmo espaço/)
  expect(transferDetails(profile, from, { ...to, locked: true }, rules).restriction).toMatch(/Desbloqueie/)
  expect(transferDetails(profile, from, { ...to, id: 'tier-5-armor' }, rules).restriction).toMatch(/categoria e a classe/)
  expect(transferDetails(profile, from, { ...to, pins: ['pin-life', 'pin-life', 'pin-life', 'pin-life'] }, rules).restriction).toMatch(/encaixes/)
  expect(transferDetails(profile, { ...from, edition: { ...from.edition!, boundTo: 'hero' } }, to, rules).restriction).toMatch(/mesmo vínculo/)
  const options = balance.enhancement.evolution
  const withoutGems = evolutionDetails(profile, from, { ...options, preserve: { ...options.preserve, gems: false } })!
  expect(withoutGems).toMatchObject({ next: { pins: [] }, returnedGems: from.pins })
  expect(() => parseBalanceConfig({ ...balance, enhancement: { ...balance.enhancement, evolution: { ...options, firstTier: 10 } } })).toThrow('enhancement.evolution')
})

it('serializa confirmação concorrente e recarrega a evolução com um único débito', async () => {
  const repo = await SaveRepository.open()
  const tab = await SaveRepository.open()
  try {
    const initial = await repo.commit(null, () => ready())
    const change = (current: typeof initial | null) => evolveEquipment(current!, 'origin', 'tier-4-weapon')
    const saved = await repo.commit(initial.revision, change)
    await expect(tab.commit(initial.revision, change)).rejects.toThrow('outra aba')
    const restored = await tab.load()
    expect(restored?.revision).toBe(saved.revision)
    expect(restored?.relicary.stock).toEqual({ graft: 3, 'tier-6-residue': 6 })
    expect(restored?.relicary.relics.map(({ id }) => id)).toEqual(['tier-5-weapon', 'tier-5-weapon'])
  } finally {
    repo.close()
    tab.close()
  }
})
