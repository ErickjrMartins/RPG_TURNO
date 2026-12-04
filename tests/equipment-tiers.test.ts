import { transferEquipment } from '../src/domain/equipment-migration'
import { expect, it } from 'vitest'
import { balance, parseBalanceConfig } from '../src/content/balance'
import { advancedTiers, equipmentTier, equipmentTiers, tierChallengeZone } from '../src/content/equipment-tiers'
import { relicSpec, stock } from '../src/content/relics'
import { startBattle } from '../src/domain/battle'
import { expeditionSpoils, tierChallengeBlock } from '../src/domain/campaign'
import { craftRelic, craftingDetails } from '../src/domain/crafting'
import { equipmentBonuses, equipmentDetails } from '../src/domain/equipment-scaling'
import { xpAtLevel } from '../src/domain/experience'
import { victoryExperience } from '../src/domain/experience-rewards'
import { decodeProfile, equip, heroGearWearer, newProfile, settleAttempt, startAttempt, type Profile } from '../src/domain/profile'
import { activeGearSets, addRelic, addStock, newRelicary } from '../src/domain/relicary'
import { missionsView } from '../src/ui/campaign'
import { relicaryView } from '../src/ui/relicary'

function ready(level: number): Profile {
  const profile = newProfile('Iara', 'warrior', 'feminine')
  return {
    ...profile, hero: { ...profile.hero, xp: xpAtLevel(level) }, completed: ['ruins', 'gate'],
    campaign: { ...profile.campaign, zones: { frostpath: { clears: 1, stars: 2 } } }, gold: 100,
  }
}

it('define dez faixas contíguas e permite acrescentar famílias por configuração', () => {
  expect(equipmentTiers.map(({ name, minLevel, maxLevel }) => [name, minLevel, maxLevel])).toEqual([
    ['Recruta', 1, 9], ['Guardião', 10, 19], ['Profanado', 20, 29], ['Abissal', 30, 39], ['Ancestral', 40, 49],
    ['Imperial', 50, 59], ['Primordial', 60, 69], ['Celestial', 70, 79], ['Caótico', 80, 89], ['Divino', 90, 100],
  ])
  const withTiers = (tiers: typeof balance.equipment.tiers) => ({ ...balance, equipment: { ...balance.equipment, flatScaling: { ...balance.equipment.flatScaling, maxItemLevel: 110 }, tiers } })
  const extension = { ...balance.equipment.tiers.at(-1)!, name: 'Eclipse', minLevel: 101, maxLevel: 110, statBudget: 5.2 }
  expect(parseBalanceConfig(withTiers([...balance.equipment.tiers, extension])).equipment.tiers).toHaveLength(11)
  expect(() => parseBalanceConfig(withTiers([...balance.equipment.tiers, { ...extension, minLevel: 102 }]))).toThrow('equipment.tiers')
  expect(() => parseBalanceConfig(withTiers([...balance.equipment.tiers, { ...extension, statBudget: 1 }]))).toThrow('equipment.tiers')
})

it('oferece material, arma, armadura, conjunto, receitas e requisito de nível em todas as famílias avançadas', () => {
  for (const tier of advancedTiers) {
    const profile = ready(tier.minLevel)
    expect(tierChallengeBlock(profile, tier.id)).toBeUndefined()
    expect(tierChallengeBlock(ready(tier.minLevel - 1), tier.id)).toContain(String(tier.minLevel))
    expect(stock[tier.materialId]).toMatchObject({ category: 'Materiais' })
    for (const [id, category] of [[tier.weapon, 'weapon'], [tier.armor, 'armor']] as const) {
      const item = addRelic(newRelicary(), id, 'grant', 'test').relics[0]!
      expect(relicSpec(id)).toMatchObject({ category, setId: tier.setId })
      expect(equipmentDetails(item)).toMatchObject({
        requiredLevel: tier.minLevel, tier: { id: tier.id }, recipe: { materials: { [tier.materialId]: 6 } },
      })
    }
  }
})

it('persiste a seleção, fixa o combate no nível de entrada do tier e concede o material apenas na vitória', () => {
  const tier = equipmentTier(2)!
  expect(() => startAttempt(ready(9), tierChallengeZone, 1, { challenge: true, tier: 2 })).toThrow('Requer nível 10')
  expect(() => startAttempt(ready(20), tierChallengeZone, 1, { tier: 2 })).toThrow('Escolha um desafio')
  const active = startAttempt(ready(30), tierChallengeZone, 1, { challenge: true, tier: 2 })
  expect(decodeProfile(JSON.parse(JSON.stringify(active)))?.pending?.tier).toBe(2)
  expect(decodeProfile({ ...active, pending: { ...active.pending, tier: 999 } })).toBeNull()
  expect(Math.max(...startBattle(active).units.filter((unit) => unit.team === 'enemies').map((unit) => unit.level ?? 0))).toBe(10)
  expect(victoryExperience({ ...active, campaign: { ...active.campaign, zones: { observatory: { clears: 1, stars: 2 } } } }, active.pending!)).toBe(0)
  expect(settleAttempt(active, active.pending!, 'defeat', 1).relicary.stock[tier.materialId]).toBeUndefined()
  const win = settleAttempt(active, active.pending!, 'victory', 1)
  expect(win.relicary.stock[tier.materialId]).toBe(balance.loot.tierResiduePerClear)
  expect(win.relicary.relics[0]?.id).toBe('abyss-heart')
  expect(settleAttempt(win, active.pending!, 'victory', 2)).toBe(win)
  const drops = Array.from({ length: 2000 }, (_, seed) =>
    expeditionSpoils({ ...active.pending!, seed }, tierChallengeZone, false)[0]!.relic)
  expect(new Set(drops.filter(Boolean))).toEqual(new Set([tier.weapon, tier.armor]))
})

it('fabrica, cobra os materiais corretos, equipa com nível válido e mantém a ressonância dentro da família', () => {
  const tier = equipmentTier(2)!
  const profile = ready(10)
  const plan = craftingDetails(profile, tier.weapon)
  const ingredients = Object.fromEntries(plan.materials.map(({ id, amount }) => [id, amount * 2]))
  const residue = plan.recipe!.materials[tier.materialId]!
  expect(residue).toBe(9)
  const bag = addStock(addRelic(profile.relicary, tier.armor, 'legend', tierChallengeZone, 'Lendário'),
    ingredients)
  const supplied = { ...profile, relicary: bag }
  expect(() => craftRelic({ ...supplied, hero: ready(9).hero }, tier.weapon)).toThrow('Requer nível 10')
  expect(() => craftRelic({ ...supplied, gold: 0 }, tier.weapon)).toThrow('Créditos insuficientes')
  expect(() => craftRelic({ ...supplied, relicary: addStock(bag, { [tier.materialId]: -(residue * 2) }) }, tier.weapon)).toThrow('Materiais insuficientes')
  expect(craftingDetails(profile, 'veil-edge').recipe?.outputId).toBe('veil-edge')
  const made = craftRelic(supplied, tier.weapon)
  const again = craftRelic(made, tier.weapon)
  expect(made.gold).toBe(82)
  expect(made.relicary.stock[tier.materialId]).toBe(residue)
  expect(new Set(again.relicary.relics.map(({ key }) => key)).size).toBe(3)
  expect(decodeProfile(JSON.parse(JSON.stringify(again)))?.relicary.relics.at(-1)?.edition).toMatchObject({
    level: 10, source: 'craft', recipeId: `forge-${tier.weapon}`,
  })
  const weapon = made.relicary.relics.at(-1)!
  expect(() => equip({ ...made, hero: ready(9).hero }, weapon.key)).toThrow('Requer nível 10')
  const equipped = equip(equip(made, weapon.key), 'legend')
  expect(activeGearSets(equipped.relicary, heroGearWearer(equipped.hero))).toEqual([tier.setId])
})

it('mantém o investimento de refino ao avançar entre famílias', () => {
  const tier = equipmentTier(2)!
  const bag = addRelic(addRelic(newRelicary(), 'veil-edge', 'recruta', 'watch'), tier.weapon, 'guardiao', 'craft')
  const [old, next] = bag.relics as [typeof bag.relics[number], typeof bag.relics[number]]
  const improved = { ...old, refine: 8, grade: 2, pins: ['pin-power' as const] }
  expect(equipmentBonuses(old).power).toBeLessThan(equipmentBonuses(next).power)
  expect(equipmentBonuses(improved).power).toBeGreaterThan(equipmentBonuses(next).power)
  for (const [index, tier] of advancedTiers.slice(1).entries()) {
    const previous = advancedTiers[index]!
    const low = addRelic(newRelicary(), previous.weapon, 'low', 'craft').relics[0]!
    const high = addRelic(newRelicary(), tier.weapon, 'high', 'craft').relics[0]!
    expect(equipmentBonuses(low).power).toBeLessThan(equipmentBonuses(high).power)
    expect(equipmentBonuses({ ...low, refine: 5 }).power).toBeGreaterThan(equipmentBonuses(high).power)
  }
  const transferred = transferEquipment({ ...ready(10), completed: ['ruins'], relicary: { ...bag, stock: { graft: 1 }, relics: [improved, next] } }, old.key, next.key).relicary
  expect(transferred.relics.map(({ refine }) => refine)).toEqual([0, 8])
})

it('apresenta os desafios bloqueados e o material da família selecionada na Forja', () => {
  expect(missionsView(ready(9), false, 2, '')).toContain('data-action="tier-expedition" data-value="2" disabled>Requer nível 10')
  expect(missionsView(ready(10), false, 2, '')).toContain('data-action="tier-expedition" data-value="2" >Iniciar desafio')
  const forge = relicaryView(ready(10), { chosen: '', filter: 'Tudo', bulk: false, family: 2 }, '')
  expect(forge).toContain('Lâmina · Guardião')
  expect(forge).toContain('Manto · Guardião')
  expect(forge).toContain('Resíduo · Guardião</b><span class="loss">0 / 9')
})
