import { balance } from '../content/balance'
import { percentagePowerAttributes, powerAttributeKeys, type PowerAttribute } from '../content/power-attributes'
import type { Skill } from '../content/adventure'
import type { ClassId } from '../content/classes'
import { bastionReduction, type Battle, type Unit } from './battle'
import { criticalChanceFor, criticalMultiplierFor, heroCombatPreparation, heroSkillsFor, masteryMilestones, skillPotencyFor } from './hero-combat'
import { attributesFor, type Profile } from './profile'

type PowerAttributes = Readonly<Partial<Record<PowerAttribute, number>>>
type HeroAttributes = ReturnType<typeof attributesFor>
const { weights, benchmark } = balance.combatPower
const { resources, oath, abyss } = balance.combat
const setRules = balance.equipment.collections
const percentageKeys = new Set<PowerAttribute>(percentagePowerAttributes)
const attackOf = (classId: ClassId) => classId === 'mage' ? 'magicAttack' : 'physicalAttack'

export function powerFromAttributes(attributes: PowerAttributes): number {
  return powerAttributeKeys.reduce((total, key) =>
    total + (attributes[key] ?? 0) * (percentageKeys.has(key) ? 100 : 1) * weights[key], 0)
}

function heroPowerAttributes(profile: Profile, stats: HeroAttributes, preparation: ReturnType<typeof heroCombatPreparation>): PowerAttributes {
  const { arcana, setEffects } = preparation
  const jurasUnlocked = profile.completed.includes('ruins')
  const affinityLimit = Math.max(0, Math.ceil(stats.hp * oath.hpFraction) - oath.minCost)
  return {
    maxHealth: stats.hp,
    [attackOf(profile.hero.classId)]: stats.power,
    generalDefense: stats.defense,
    criticalChance: criticalChanceFor(stats),
    bonusCriticalDamage: criticalMultiplierFor(setEffects.criticalDamage) - criticalMultiplierFor(),
    formationSpeed: stats.speedBonus,
    maxMana: resources.energyCap,
    damageReduction: stats.damageReduction,
    resistance: stats.resistance,
    affinity: jurasUnlocked ? Math.min(affinityLimit, stats.affinity + arcana.affinity) : 0,
  }
}

function restorativeOutput(skill: Skill, health: number, healingMultiplier = 1, shieldMultiplier = 1): number {
  const heal = (skill.heal ?? 0) + (skill.healPercent ?? 0) * health
  const mending = skill.effect?.kind === 'mending' ? skill.effect.strength * health : 0
  const shield = skill.effect?.kind === 'shield' ? skill.effect.strength : 0
  return (heal + mending) * healingMultiplier + shield * shieldMultiplier
}

function tacticalOutput(skill: Skill, potency: number, extraRounds = 0): number {
  const effect = skill.effect
  if (!effect || effect.kind === 'shield' || effect.kind === 'mending') return 0
  const weight = effect.kind === 'burning' ? benchmark.supportPerHealth : benchmark.hostileEffectPerRound
  return effect.strength * potency * (effect.rounds + extraRounds) * weight
}

function progressionPower(profile: Profile, stats: HeroAttributes, preparation: ReturnType<typeof heroCombatPreparation>, scored: PowerAttributes): number {
  const { arcana, setEffects: sets, glyph, energy, abyssRank } = preparation
  const jurasUnlocked = profile.completed.includes('ruins')
  const skills = heroSkillsFor(profile, jurasUnlocked, arcana)
  const reference = heroSkillsFor({ ...profile, mageRanks: {} }, jurasUnlocked)
  const extraRounds = (sets.debuffRounds ?? 0) + (glyph === 'void' ? balance.combat.effects.voidGlyphRounds : 0)
  const support = 1 + (sets.supportPower ?? 0)
  const attackWeight = weights[attackOf(profile.hero.classId)]
  let trained = 0

  for (const skill of skills) {
    if (skill.abyss) continue
    const base = reference.find(({ id }) => id === skill.id)
    if (!base) continue
    const mastery = profile.relicary.mastery[skill.id]
    const jura = jurasUnlocked && skill.cost && !skill.resource ? benchmark.juraShare : 0
    const regular = skillPotencyFor(mastery) * (1 - jura)
    const boosted = skillPotencyFor(mastery, true) * jura
    const potency = regular + boosted
    const basePotency = 1 + jura * oath.potencyBonus
    const damageBonus = (skill.cost ? sets.paidDamage ?? 0 : sets.basicDamage ?? 0) + (sets.executeDamage ?? 0) * benchmark.executeShare
    const damage = (skill.damage ?? 0) * (potency * (1 + damageBonus) + boosted * (sets.oathDamage ?? 0))
    const damageDelta = (damage - (base.damage ?? 0) * basePotency) * stats.power * attackWeight * benchmark.attackPerSkillDamage
    const restored = restorativeOutput(skill, stats.hp, (1 + arcana.healing) * support, support) * potency
    const healingDelta = (restored - restorativeOutput(base, stats.hp) * basePotency) * benchmark.supportPerHealth
    const utilityDelta = tacticalOutput(skill, potency, extraRounds) - tacticalOutput(base, basePotency)
    const remainingOathCost = Math.max(0, Math.ceil(stats.hp * oath.hpFraction) - oath.minCost - (scored.affinity ?? 0))
    const saving = Math.min(remainingOathCost, masteryMilestones(mastery, true) * oath.discountPerMilestone) * jura * weights.affinity
    trained += (damageDelta + healingDelta + utilityDelta + saving) / (1 + skill.cooldown)
  }

  // The benchmark scores only added capacity, with a short shared horizon across classes.
  const initialResource = energy - resources.energyInitial
  const generatedResource = ((sets.roundEnergy ?? 0) + (sets.criticalEnergy ?? 0) * (scored.criticalChance ?? 0)) * benchmark.rounds
  const barrier = (sets.openingShield ?? 0) * stats.hp * weights.maxHealth * benchmark.shieldShare
  const guard = (sets.criticalGuard ?? 0) * setRules.guardAt * weights.damageReduction * 100
  const healing = (sets.allyHeal ?? 0) * stats.hp * benchmark.rounds * benchmark.supportPerHealth
  const abyssResource = jurasUnlocked ? arcana.macula + arcana.abyssDiscount * benchmark.abyssShare : 0
  const abyssPulse = jurasUnlocked ? (arcana.pulse + (abyssRank === 2 && profile.hero.classId === 'mage'
    ? abyss.circlePulseRankTwo - abyss.circlePulse : 0)) * 3 * benchmark.abyssShare : 0
  const promotedAbyss = !jurasUnlocked || abyssRank < 2 ? 0 : profile.hero.classId === 'warrior'
    ? (abyss.bastionDamage - abyss.bastionDamageRankTwo) * 100 * weights.damageReduction + abyss.bastionShieldRankTwo - abyss.bastionShield
    : profile.hero.classId === 'archer' ? (abyss.hunterMarkRankTwo - abyss.hunterMark) * stats.power * attackWeight * benchmark.attackPerSkillDamage : 0
  return trained + barrier + guard + healing + abyssPulse + promotedAbyss * benchmark.abyssShare
    + (initialResource + generatedResource + abyssResource) * benchmark.resource
}

export function combatPowerFor(profile: Profile, attributes = attributesFor(profile)): number {
  const preparation = heroCombatPreparation(profile)
  const scored = heroPowerAttributes(profile, attributes, preparation)
  return Math.round(powerFromAttributes(scored) + progressionPower(profile, attributes, preparation, scored))
}

export function temporaryPowerFor(battle: Pick<Battle, 'abyss' | 'setEffects'>, hero: Unit, classId: ClassId): number {
  const guard = hero.hp <= hero.maxHp * setRules.guardAt ? battle.setEffects?.criticalGuard ?? 0 : 0
  const passiveReduction = (hero.damageReduction ?? 0) + guard
  const cap = balance.combat.damage.maxDamageReduction
  const activeReduction = Math.min(cap, passiveReduction + bastionReduction(battle.abyss, hero.team)) - Math.min(cap, passiveReduction)
  const parts = { maxHealth: 0, damageReduction: activeReduction, [attackOf(classId)]: 0 }
  for (const effect of hero.effects) {
    if (effect.kind === 'shield' && effect.source !== 'opening-set') parts.maxHealth += effect.strength
    if (effect.kind === 'mending') parts.maxHealth += hero.maxHp * effect.strength
    if (effect.kind === 'burning') parts.maxHealth -= effect.strength
    if (effect.kind === 'weakened') parts[attackOf(classId)] = -hero.power * effect.strength
    if (effect.kind === 'marked') parts.damageReduction -= effect.strength
  }
  return Math.round(powerFromAttributes(parts))
}
