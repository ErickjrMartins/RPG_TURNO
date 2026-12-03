import { abyssSpecs, skillsByClass, type Skill } from '../content/adventure'
import { balance } from '../content/balance'
import { configuredMageSpell, isMageSpell, mageBonuses } from './mage'
import { heroGearWearer, type Profile } from './profile'
import { equipmentSetEffects, glyphFamily, type Mastery } from './relicary'
import { styleBonuses } from './wardrobe'

const { critical, mastery, oath, resources } = balance.combat

export function criticalChanceFor(actor: { precision: number; criticalChance?: number }): number {
  return Math.min(critical.maxChance, critical.baseChance + actor.precision / critical.precisionDivisor + (actor.criticalChance ?? 0))
}

export function criticalMultiplierFor(bonus = 0): number {
  return critical.multiplier * (1 + bonus)
}

export function masteryMilestones(entry: Mastery | undefined, overcharge: boolean): number {
  const path = overcharge ? 'oath' : 'safe'
  return Number(entry?.[5] === path) + Number(entry?.[10] === path)
}

export function skillPotencyFor(entry: Mastery | undefined, overcharge = false): number {
  return 1 + (overcharge ? oath.potencyBonus : 0) + ((entry?.level ?? 1) - 1) * mastery.potencyPerRank
    + masteryMilestones(entry, overcharge) * mastery.potencyPerMilestone
}

export function heroSkillsFor(profile: Pick<Profile, 'hero' | 'mageRanks' | 'mageLoadout'>, jurasUnlocked: boolean,
  arcana = mageBonuses(profile.mageRanks, profile.mageLoadout)): readonly Skill[] {
  const { classId } = profile.hero
  const baseSkills = skillsByClass[classId].map((skill): Skill => {
    if (classId !== 'mage') return skill
    if (skill.id === 'spark' && arcana.spark) return { ...skill, damage: (skill.damage ?? 0) * (1 + arcana.spark), description: `${skill.description} Árvore: +${Math.round(arcana.spark * 100)}% de potência.` }
    if (skill.id === 'rain' && skill.effect && arcana.burn) return { ...skill, effect: { ...skill.effect, strength: skill.effect.strength + arcana.burn }, description: `${skill.description} Árvore: +${arcana.burn} dano periódico.` }
    const extraHeal = skill.id === 'renew' ? arcana.renew : skill.id === 'chorus' ? arcana.chorus : 0
    return extraHeal && skill.heal ? { ...skill, heal: skill.heal + extraHeal, description: `${skill.description} Árvore: +${extraHeal} cura.` } : skill
  })
  if (!jurasUnlocked) return baseSkills.filter((skill) => skill.id !== 'chorus')
  const loadout = profile.mageLoadout
  const readySkills = loadout ? loadout.active.flatMap((id) => isMageSpell(id)
    ? [configuredMageSpell(id, profile.mageRanks)] : baseSkills.filter((skill) => skill.id === id)) : baseSkills
  const abyss = { ...abyssSpecs[classId], cost: abyssSpecs[classId].cost - arcana.abyssDiscount }
  return [...readySkills, abyss]
}

export function heroCombatPreparation(profile: Profile) {
  const wearer = heroGearWearer(profile.hero)
  const glyph = glyphFamily(profile.relicary)
  const setEffects = equipmentSetEffects(profile.relicary, wearer)
  const arcana = mageBonuses(profile.mageRanks, profile.mageLoadout)
  const energy = Math.min(resources.energyCap, (glyph === 'pest' ? resources.pestGlyphEnergy : resources.energyInitial)
    + styleBonuses(profile.wardrobe).energy + arcana.focus + (setEffects.openingEnergy ?? 0))
  const abyssRank = wearer.level >= 2 && (profile.city.buildings.council.level >= 2 || profile.completed.includes('gate')) ? 2 : 1
  return { arcana, glyph, setEffects, energy, abyssRank }
}
