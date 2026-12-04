import { strengthenRelic } from '../src/domain/strengthening'
import { expect, it } from 'vitest'
import { balance } from '../src/content/balance'
import { combatPowerFor } from '../src/domain/combat-power'
import { equipmentTier, tierChallengeZone } from '../src/content/equipment-tiers'
import { materialOrigins } from '../src/content/material-sources'
import { equipmentBonuses, gemSlotsFor, rarityFor } from '../src/domain/equipment-scaling'
import { craftRelic, craftingDetails } from '../src/domain/crafting'
import { xpAtLevel } from '../src/domain/experience'
import { battleLootTables, rollStock } from '../src/domain/loot'
import { decodeProfile, equip, newProfile, settleAttempt, startAttempt, type Profile } from '../src/domain/profile'
import { addRelic, addStock, dismantleRelic, dismantleRewards, findRelic, gradeRelic, lockRelic, removePin, setPin } from '../src/domain/relicary'
import { smithingDetails, smithRelic } from '../src/domain/smithing'
import { forgeView } from '../src/ui/smithing'
import { forgePowerPreview } from '../src/ui/forge-preview'
import { strengtheningDetails } from '../src/domain/strengthening'

const signature = balance.crafting.signature
const blade = equipmentTier(signature.tier)!.weapon
const now = Date.UTC(2026, 11, 5, 12)

function ready(level = 30): Profile {
  const profile = newProfile('Iara', 'warrior', 'feminine')
  return { ...profile, gold: 300, hero: { ...profile.hero, xp: xpAtLevel(level) }, completed: ['ruins', 'gate'],
    campaign: { ...profile.campaign, zones: { frostpath: { clears: 1, stars: 2 } } },
  }
}

it('mostra requisitos, faltas, locais, origem e atributos mesmo com a receita indisponível', () => {
  const profile = ready(29)
  const plan = craftingDetails(profile, blade, 'signature')
  expect(plan).toMatchObject({ level: 30, tier: { id: 4 }, rarity: 'Lendário', blueprint: { available: 0, missing: 1 },
    recipe: { credits: 100, outputId: blade, outputQuantity: 1 } })
  expect(plan.restrictions).toEqual(['Requer nível 30.', 'Desbloqueio necessário · Projeto da Lâmina Abissal.', 'Materiais insuficientes.'])
  expect(plan.materials).toContainEqual(expect.objectContaining({ id: 'material-4-ore', amount: 14, missing: 14,
    sources: expect.arrayContaining(['Desafio T4 da Torre das Cinzas', 'Fundição de Obsidiana na Oficina']) }))
  expect(plan.materials).toEqual(expect.arrayContaining([
    expect.objectContaining({ id: 'material-4-soul', amount: 3 }),
    expect.objectContaining({ id: 'material-4-boss-core', amount: 3 }),
  ]))
  expect(materialOrigins('glyph-void')).toContain('Túnel do Silêncio')
  expect(materialOrigins('tier-4-residue')).toContain('Desafio T4 da Torre das Cinzas')
  const view = forgeView(profile, 4)
  for (const label of ['Comparação de atributos', 'Projeto obtido ao vencer', 'Projeto da Lâmina Abissal (reutilizável)', 'Minério Abissal</b><span class="loss">0 / 14', 'Faltam 14', '100% de sucesso', 'Prévia de poder · Requer nível 30.']) {
    expect(view).toContain(label)
  }
})

it('entrega o projeto somente ao vencer o desafio correspondente e registra uma entrega', () => {
  const attempt = startAttempt(ready(), tierChallengeZone, 10, { challenge: true, tier: 4 })
  const lost = settleAttempt(attempt, attempt.pending!, 'defeat', now)
  expect(lost.relicary.stock[signature.blueprint]).toBeUndefined()
  const won = settleAttempt(attempt, attempt.pending!, 'victory', now)
  expect(won.relicary.stock[signature.blueprint]).toBe(1)
  expect(won.campaign.last?.spoils[0]?.rewards[signature.blueprint]).toBe(1)
  expect(won.loot?.history[0]?.awards).toContainEqual({ kind: 'stock', item: signature.blueprint, amount: 1, source: 'dungeon:observatory:project' })
  const repeat = startAttempt(won, tierChallengeZone, 15, { challenge: true, tier: 4 })
  expect(settleAttempt(repeat, repeat.pending!, 'victory', now).relicary.stock[signature.blueprint]).toBe(1)
  const other = startAttempt(ready(), tierChallengeZone, 19, { challenge: true, tier: 3 })
  expect(settleAttempt(other, other.pending!, 'victory', now).relicary.stock[signature.blueprint]).toBeUndefined()
})

it('fabrica a edição lendária com atributos idênticos à previsão e preserva o projeto', () => {
  const hero = ready()
  const inputs = craftingDetails(hero, blade, 'signature').materials
  const stock = Object.fromEntries(inputs.map(({ id, amount }) => [id, amount]))
  const readyBag = addStock(hero.relicary, { ...stock, [signature.blueprint]: 1 })
  const supplied = { ...hero, relicary: readyBag }
  const before = craftingDetails(supplied, blade, 'signature')
  const made = craftRelic(supplied, blade, 'signature')
  const item = made.relicary.relics[0]!
  expect(rarityFor(item)).toBe('Lendário')
  expect(equipmentBonuses(item)).toEqual(before.attributes)
  expect(forgePowerPreview(supplied, before.preview!, 'craft')).toMatchObject({
    before: combatPowerFor(supplied), after: combatPowerFor(equip(made, item.key)), slot: 'weapon',
  })
  expect(gemSlotsFor(item)).toBe(before.gemSlots)
  expect(made.gold).toBe(supplied.gold - 100)
  expect(made.relicary.stock).toEqual({ [signature.blueprint]: 1 })
  expect(decodeProfile(JSON.parse(JSON.stringify(made)))?.relicary.relics[0]?.edition?.recipeId).toBe(`forge-legendary-${blade}`)
  expect(() => craftRelic({ ...supplied, gold: 99 }, blade, 'signature')).toThrow('Créditos insuficientes')
  expect(() => craftRelic({ ...supplied, relicary: { ...readyBag, stock } }, blade, 'signature')).toThrow('Desbloqueio necessário')
  expect(supplied.relicary.stock).toEqual({ ...stock, [signature.blueprint]: 1 })
})

it('mantém o tempo esperado de obtenção da receita T4 dentro de uma faixa de vitórias', () => {
  const attempt = { encounter: tierChallengeZone, challenge: true, tier: 4 } as const
  const tables = battleLootTables(attempt)
  const inputs = craftingDetails(ready(), blade, 'signature').materials
  const sample = Array.from({ length: 128 }, (_, trial) => {
    const counts = new Map<string, number>()
    for (let wins = 1; wins <= 40; wins++) {
      for (const award of rollStock(tables, Math.imul(trial + 1, 1664525) + wins, 1, 30)) {
        counts.set(award.item, (counts.get(award.item) ?? 0) + award.amount)
      }
      if (inputs.every(({ id, amount }) => (counts.get(id) ?? 0) >= amount)) return wins
    }
    return 41
  }).sort((a, b) => a - b)
  expect(sample[64]).toBeGreaterThanOrEqual(6)
  expect(sample[64]).toBeLessThanOrEqual(13)
})

it('fortalece, evolui, refina atributo e encanta respeitando a previsão e os requisitos', () => {
  const profile = ready()
  let bag = addStock(addRelic(profile.relicary, 'veil-edge', 'test-blade', 'watch'), {
    ash: 2, ichor: 3, 'curse-core': 1, 'material-1-stone': 2, 'material-1-crystal': 2,
    'material-1-essence': 3, 'material-1-catalyst': 2,
  })
  bag = strengthenRelic({ ...profile, relicary: bag }, 'test-blade', () => 0).profile.relicary
  bag = gradeRelic(bag, 'test-blade')
  const item = findRelic(bag, 'test-blade')
  expect(item).toMatchObject({ grade: 2, refine: 1 })
  const fed = { ...profile, relicary: bag }
  expect(() => smithRelic(fed, item.key, { kind: 'polish', attribute: 'hp' })).toThrow('atributo de base')
  const polished = smithRelic(fed, item.key, { kind: 'polish', attribute: 'power' })
  expect(equipmentBonuses(polished.relicary.relics[0]!).power).toBeGreaterThan(equipmentBonuses(item).power)
  const action = { kind: 'enchant', rate: 'damageReduction' } as const
  const enchanted = smithRelic(polished, item.key, action)
  expect(equipmentBonuses(enchanted.relicary.relics[0]!)).toEqual(smithingDetails(polished, polished.relicary.relics[0]!, action).attributes)
  expect(decodeProfile(JSON.parse(JSON.stringify(enchanted)))?.relicary.relics[0]).toMatchObject({ refinedAttribute: 'power', enchantment: 'damageReduction' })
})

it('projeta o poder com a peça fortalecida, equipada ou guardada, sem alterar o perfil', () => {
  const profile = ready()
  const relicary = addStock(addRelic(profile.relicary, 'veil-edge', 'blade', 'watch'), { ash: 2, ichor: 1 })
  const stored = { ...profile, relicary }
  const item = findRelic(relicary, 'blade')
  const plan = strengtheningDetails(stored, item)!
  const strengthened = strengthenRelic(stored, item.key, () => 0).profile
  expect(forgePowerPreview(stored, plan.next, 'strengthen')).toMatchObject({
    before: combatPowerFor(stored), after: combatPowerFor(equip(strengthened, item.key)), slot: 'weapon',
  })
  const equipped = equip(stored, item.key)
  expect(forgePowerPreview(equipped, strengtheningDetails(equipped, findRelic(equipped.relicary, 'blade'))!.next, 'strengthen')).toMatchObject({
    before: combatPowerFor(equipped), after: combatPowerFor(strengthenRelic(equipped, item.key, () => 0).profile),
  })
  expect(findRelic(stored.relicary, 'blade').refine).toBe(0)
  expect(stored.relicary.slots.weapon).toBeUndefined()
})

it('ascende uma única vez sem trocar a peça, os encaixes ou o vínculo', () => {
  const profile = ready()
  const bag = addStock(addRelic(profile.relicary, 'veil-rosary', 'rosary', 'core', 'Raro'), {
    'material-1-ascension': 8, 'material-1-boss-core': 4, 'pin-guard': 1,
  })
  expect(() => smithRelic({ ...profile, relicary: bag }, 'rosary', { kind: 'ascend' })).toThrow('grau 3')
  const promoted = { ...bag, relics: bag.relics.map((entry) => ({ ...entry, grade: 3, refine: 5 })) }
  const equipped = equip({ ...profile, relicary: setPin(promoted, 'rosary', 'pin-guard') }, 'rosary')
  const ascended = smithRelic(equipped, 'rosary', { kind: 'ascend' })
  expect(ascended.relicary.slots.rosary).toBe('rosary')
  expect(ascended.relicary.relics[0]).toMatchObject({ key: 'rosary', ascended: true, grade: 3, refine: 5, pins: ['pin-guard'],
    edition: { rarity: 'Épico', boundTo: 'hero' } })
  expect(decodeProfile(JSON.parse(JSON.stringify(ascended)))?.relicary.relics[0]?.ascended).toBe(true)
  expect(() => smithRelic(ascended, 'rosary', { kind: 'ascend' })).toThrow('já foi ascendida')
})

it('recupera as gemas no desmonte individual e protege itens equipados ou bloqueados', () => {
  const profile = ready()
  const bag = addStock(addRelic(profile.relicary, 'veil-edge', 'blade', 'watch', 'Lendário'), { 'pin-power': 2 })
  const withPin = setPin(bag, 'blade', 'pin-power')
  expect(removePin(withPin, 'blade', 0).stock['pin-power']).toBe(2)
  expect(() => dismantleRelic(equip({ ...profile, relicary: withPin }, 'blade').relicary, 'blade')).toThrow('Desequipe')
  expect(() => dismantleRelic(lockRelic(withPin, 'blade'), 'blade')).toThrow('desbloqueie')
  expect(dismantleRewards(withPin.relics)).toEqual({ ash: 2, 'pin-power': 1 })
  const dismantled = dismantleRelic(withPin, 'blade')
  expect(dismantled.relics).toEqual([])
  expect(dismantled.stock).toEqual({ ash: 2, 'pin-power': 2 })
})
