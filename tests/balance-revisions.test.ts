import { expect, it } from 'vitest'
import { encounters } from '../src/content/adventure'
import { balance } from '../src/content/balance'
import { bundledBalance, withBalance } from '../src/content/balance/runtime'
import { validateStudioBalance, writeField } from '../src/content/balance/studio-fields'
import { familyMaterial } from '../src/content/materials'
import { combatPowerFor } from '../src/domain/combat-power'
import { craftingDetails } from '../src/domain/crafting'
import { dungeonRewardQuote } from '../src/domain/dungeons'
import { creditsRemaining } from '../src/domain/economy'
import { encounterBoss, encounterScale } from '../src/domain/enemy-scaling'
import { equipmentBonuses } from '../src/domain/equipment-scaling'
import { xpAtLevel } from '../src/domain/experience'
import { gearOdds } from '../src/domain/loot'
import { attributesFor, equip, newProfile } from '../src/domain/profile'
import { materialYield } from '../src/domain/recipe-scaling'
import { addRelic, createRelic } from '../src/domain/relicary'
import { strengtheningCosts } from '../src/domain/strengthening'

it('lê fórmulas e catálogos derivados da revisão correta sem contaminar outros cálculos', () => {
  const candidate = structuredClone(bundledBalance)
  writeField(candidate, 'experience.hero.baseXp', 200)
  writeField(candidate, 'character.classes.warrior.hp', 200)
  writeField(candidate, 'equipment.rarities.Raro.multiplier', 1.48)
  writeField(candidate, 'enemies.bossStats.gate.hp', 1.5)
  writeField(candidate, 'dungeonRewards.encounters.ruins.gold', 76)
  writeField(candidate, 'enhancement.refine.baseCredits', 4)
  writeField(candidate, 'economy.repeatCreditsPerDay', 190)
  writeField(candidate, 'dungeons.baseGold', 33)
  writeField(candidate, 'loot.equipment.normal.chance', 0.64)
  writeField(candidate, 'materials.salePerTier', 0)
  writeField(candidate, 'crafting.scaling.effort.tierChallenge', 4)
  writeField(candidate, 'crafting.recipes.0.credits', 11)
  const revised = validateStudioBalance(candidate, '18.0.3')
  const blank = newProfile('Iara', 'warrior', 'feminine')
  const profile = equip({ ...blank, relicary: addRelic(blank.relicary, 'veil-edge', 'lamina', 'ruins', 'Raro') }, 'lamina')
  const inspect = () => ({
    xp: xpAtLevel(2), health: attributesFor(profile).hp, power: combatPowerFor(profile),
    gear: equipmentBonuses(createRelic('tier-2-weapon', 'tier-2', 'craft', 'Raro')).power,
    boss: encounterBoss(encounterScale({ encounter: 'gate' }))?.stats.hp,
    gold: encounters.ruins.reward.gold,
    forge: craftingDetails(profile, 'dawn-brooch').recipe?.credits,
    strengthen: strengtheningCosts(1).credits,
    repeat: creditsRemaining(profile, 'repeat', 0),
    dungeon: dungeonRewardQuote(profile, { encounter: 'watch', tier: 1, difficulty: 'normal' })?.gold,
    loot: gearOdds('watch', 2, false, undefined, 0).chance,
    price: familyMaterial('material-4-ore')?.price,
    yield: materialYield('tier-4-residue', 4),
  })
  const original = inspect()
  const changed = withBalance(revised, inspect)
  expect(changed).toMatchObject({ xp: 200, health: 200, boss: 180, gold: 76, forge: 11, strengthen: 4, repeat: 190, dungeon: 33, loot: 0.64 })
  expect(changed.power).toBeGreaterThan(original.power)
  expect(changed.gear).toBeGreaterThan(original.gear)
  expect(changed.price).toBeLessThan(original.price!)
  expect(changed.yield).toBeLessThan(original.yield)
  expect(inspect()).toEqual(original)

  withBalance(revised, () => {
    expect(withBalance(bundledBalance, inspect)).toEqual(original)
    expect(() => withBalance(bundledBalance, () => { throw new Error('Falha simulada') })).toThrow('Falha simulada')
    expect(inspect()).toEqual(changed)
  })
  expect(balance).toBe(bundledBalance)
})
