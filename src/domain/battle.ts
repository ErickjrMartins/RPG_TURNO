import { curseFormationSlot, heroFormationSlot } from './formation'
import { cisternCover, frostAmbush, galleryFlood, quarantineEvacuation, substationIsolation, tunnelSignal } from '../content/campaign'
import { balance } from '../content/balance'
import { abyssSpecs, effectNames, troops, type EffectKind, type Skill, type Visual } from '../content/adventure'
import { bossMoves, bosses, type BossId } from '../content/bosses'
import type { CoreArt, MonsterId } from '../content/monsters'
import type { EnemyCategory } from '../content/enemy-categories'
import { boundCurses, isBoundCurse, type BoundCurseId } from '../content/bindings'
import { bindingAttributes, bindingRank } from './bindings'
import type { Attributes, ClassId } from '../content/classes'
import type { EquipmentRates } from '../content/relics'
import type { SetCombatEffects } from '../content/equipment-sets'
import { isZone, type BattleScore } from './campaign'
import { criticalChanceFor, criticalMultiplierFor, heroCombatPreparation, heroSkillsFor, masteryMilestones, skillPotencyFor } from './hero-combat'
import type { Mastery } from './relicary'
import { attributesFor, recruitAttributes, type Attempt, type Profile } from './profile'
import { dungeonGuard, encounterBoss, encounterScale, reinforcements, startingEnemies, type EncounterScale, type EnemyDefinition } from './enemy-scaling'

export type Team = 'allies' | 'enemies'
export type Phase = 'player' | 'resolution' | 'victory' | 'defeat'
type Art = 'hero' | 'sentry' | 'bowman' | 'crawler' | 'wisp' | 'warden' | MonsterId | CoreArt | BoundCurseId

interface Effect {
  kind: EffectKind
  strength: number
  rounds: number
  source?: 'opening-set'
}

export interface Unit extends Attributes, Partial<EquipmentRates> {
  id: string
  name: string
  art: Art
  team: Team
  slot: number
  maxHp: number
  effects: Effect[]
  precision: number
  resistance: number
  boss?: BossId
  level?: number
  category?: EnemyCategory
  secondPhase?: true
  bindingRank?: number
}

export interface Abyss {
  classId: ClassId
  rounds: number
  rank: number
  target: string
  rear: boolean
}

type Isolation = { phase: 'waiting' | 'cut' | 'discharged' } | { phase: 'overload'; deadline: number }

interface Flood { waveAt: number; rear: boolean; gateOpened: boolean }
interface Ambush { leapAt: number; slot?: number; moved?: true; dodged: boolean }
interface Cistern { strikeAt: number; mark?: string; cover?: string; protected: boolean }

export interface Battle {
  attempt: Attempt
  enemyScale: EncounterScale
  phase: Phase
  round: number
  units: Unit[]
  energy: number
  cooldowns: Record<string, number>
  skills: readonly Skill[]
  seed: number
  queue: string[]
  reinforced: boolean
  classId: ClassId
  abyss: Abyss | null
  abyssRank: number
  jurasUnlocked: boolean
  macula: number
  corrosion: number
  affinity: number
  glyph: 'pest' | 'void' | null
  mastery: Record<string, Mastery>
  nucleus: boolean
  magePulse: number
  mageHealing: number
  sealed: boolean
  isolation?: Isolation
  flood?: Flood
  cistern?: Cistern
  ambush?: Ambush
  signalFrequencies?: number
  evacuation?: 'holding' | 'rescued' | 'failed'
  dungeonPulseRound?: number
  setEffects?: SetCombatEffects
}

export interface BattleEvent {
  kind: 'damage' | 'heal' | 'effect' | 'summon' | 'action' | 'round' | 'abyss-start' | 'abyss-end' | 'jura'
  text: string
  target?: string
  actor?: string
  amount?: number
  visual?: Visual
  spell?: string
  ability?: string
  targets?: string[]
}

interface Transition {
  state: Battle
  events: BattleEvent[]
}

const {
  damage: damageConfig, resources, effects: effectConfig, oath, abyss: abyssConfig,
} = balance.combat

const reposition: Skill = {
  id: frostAmbush.skill, name: 'Reposicionar', icon: '↶', cost: 0, cooldown: 0, target: 'ally',
  description: 'Use sua ação para tirar um aliado da área marcada e mandá-lo para uma posição livre. O salto atinge o chão marcado.',
}

const coverAlly: Skill = {
  id: cisternCover.skill, name: 'Cobrir aliado', icon: '◈', cost: 0, cooldown: 0, target: 'ally',
  description: 'Use sua ação para outro aliado interceptar o ataque com dano reduzido. Se estiver sozinho, proteja-se.',
}

const openFloodgate: Skill = {
  id: galleryFlood.skill, name: 'Abrir comporta', icon: '⇵', cost: 0, cooldown: 0, target: 'self',
  description: 'Use a rodada para desviar a onda anunciada e expor o Patriarca. Disponível uma vez por combate.',
}

const tuneRadio: Skill = {
  id: tunnelSignal.skill, name: 'Sintonizar rádio', icon: '◉',
  description: `Estabilize uma frequência e aproveite a cobertura do painel. Até ${tunnelSignal.coverShield} de escudo nesta rodada. O Pulso Ritual bloqueia o rádio.`,
  cost: 0, cooldown: 0, target: 'self',
}

const basicNpcSkill: Skill = {
  id: 'npc-attack', name: 'Ataque', icon: '', description: '', cost: 0, cooldown: 0, target: 'front', damage: 1,
}
const setRules = balance.equipment.collections

function unit(id: string, name: string, art: Art, team: Team, slot: number, attributes: Attributes & { precision?: number; resistance?: number }): Unit {
  return { id, name, art, team, slot, ...attributes, maxHp: attributes.hp, precision: attributes.precision ?? 0, resistance: attributes.resistance ?? 0, effects: [] }
}

function spawnEnemy(enemy: EnemyDefinition): Unit {
  return { ...unit(enemy.id, enemy.name, enemy.art, 'enemies', enemy.slot, enemy.stats),
    boss: enemy.boss, level: enemy.level, category: enemy.category }
}

export function startBattle(profile: Profile): Battle {
  const attempt = profile.pending
  if (!attempt) throw new Error('Não há um encontro em andamento.')
  const heroStats = attributesFor(profile)
  const enemyScale = encounterScale(attempt)
  const hero = unit('hero', profile.hero.name, 'hero', 'allies', heroFormationSlot, heroStats)
  const { arcana, glyph, setEffects, energy, abyssRank } = heroCombatPreparation(profile)
  if (setEffects.openingShield) {
    hero.effects.push({ kind: 'shield', strength: Math.max(1, Math.round(hero.maxHp * setEffects.openingShield)), rounds: setRules.shieldRounds, source: 'opening-set' })
  }
  const units = [hero]
  if (attempt.encounter === 'ruins') {
    units.push(unit('guide', 'Agente de Alvor', 'sentry', 'allies', 0, { hp: 72, power: 15, defense: 7, speed: 8 }))
  } else if (attempt.encounter === 'drill') {
    addBinding(units, profile)
    drillFormation(units)
  } else {
    for (const recruit of profile.recruits) {
      units.push(unit(recruit.id, troops[recruit.id].name, recruit.id, 'allies', recruit.slot, recruitAttributes(recruit, profile.relicary)))
    }
    if (enemyScale.content === 'nest') {
      for (let seat = 2; seat <= enemyScale.participants; seat++) {
        const slot = [0, 2, 3, 4, 5].find((spot) => !units.some((entry) => entry.team === 'allies' && entry.slot === spot))
        if (slot === undefined) break
        units.push(unit(`local-${seat}`, `Aliado local ${seat}`, seat % 2 ? 'bowman' : 'sentry', 'allies', slot,
          { hp: 73, power: 13, defense: 6, speed: 7 + seat }))
      }
    }
    addBinding(units, profile)
  }
  const rescueSlot = attempt.evacuation ? [3, 4, 5, 0, 2].find((slot) => units.every((entry) => entry.slot !== slot)) : undefined
  if (rescueSlot !== undefined) {
    const { civilianId, name, stats } = quarantineEvacuation
    units.push(unit(civilianId, name, 'sentry', 'allies', rescueSlot, stats))
  }
  units.push(...startingEnemies(enemyScale).map(spawnEnemy))
  const classId = profile.hero.classId
  const jurasUnlocked = attempt.encounter !== 'ruins'
  const skills = heroSkillsFor(profile, jurasUnlocked, arcana)
  return {
    attempt,
    enemyScale,
    phase: 'player',
    round: 1,
    units,
    energy,
    cooldowns: {},
    skills: [...skills, ...(attempt.signal ? [tuneRadio] : []), ...(attempt.floodgate ? [openFloodgate] : []),
      ...(attempt.cisternCover ? [coverAlly] : []), ...(attempt.frostAmbush ? [reposition] : [])],
    seed: attempt.seed,
    queue: [],
    reinforced: false,
    classId,
    jurasUnlocked,
    abyssRank,
    abyss: null,
    macula: jurasUnlocked ? resources.maculaInitial + arcana.macula : 0,
    corrosion: 0,
    affinity: heroStats.affinity + arcana.affinity,
    glyph,
    mastery: profile.relicary.mastery,
    nucleus: false,
    magePulse: arcana.pulse,
    mageHealing: 1 + arcana.healing,
    sealed: false,
    isolation: attempt.isolation ? { phase: 'waiting' } : undefined,
    signalFrequencies: attempt.signal ? 0 : undefined,
    evacuation: rescueSlot === undefined ? undefined : 'holding',
    setEffects,
  }
}

function addBinding(units: Unit[], profile: Profile): void {
  const id = profile.bindings.active
  if (!id) return
  const slot = curseFormationSlot(units)
  if (slot === undefined) return
  const rank = bindingRank(profile.bindings, id)
  units.push({ ...unit('bound-curse', boundCurses[id].name, id, 'allies', slot, bindingAttributes(id, rank)), bindingRank: rank })
}

function drillFormation(units: Unit[]): void {
  for (const slot of [0, 2, 3, 4, 5]) {
    if (units.some((entry) => entry.slot === slot)) continue
    const type = slot < 3 ? 'sentry' : 'bowman'
    units.push(unit(`drill-ally-${slot}`, `${troops[type].name} ${slot + 1}`, type, 'allies', slot,
      { hp: 65, power: 10, defense: 5, speed: slot < 3 ? 6 : 10 }))
  }
}

function clone(state: Battle): Battle {
  return {
    ...state,
    units: state.units.map((entry) => ({ ...entry, effects: entry.effects.map((effect) => ({ ...effect })) })),
    cooldowns: { ...state.cooldowns },
    queue: [...state.queue],
    abyss: state.abyss ? { ...state.abyss } : null,
  }
}

export function shieldOf(entry: Unit): number {
  return entry.effects.find((effect) => effect.kind === 'shield')?.strength ?? 0
}

function safeSlot(state: Battle, slot: number): number | undefined {
  const opposite = (slot + 3) % 6
  const rowStart = opposite < 3 ? 0 : 3
  const occupied = state.units.filter(({ team }) => team === 'allies').map((ally) => ally.slot)
  return [opposite, rowStart, rowStart + 1, rowStart + 2, 0, 1, 2, 3, 4, 5].find((position) => !occupied.includes(position))
}

export function availableTargets(state: Battle, skill: Skill): Unit[] {
  const living = state.units.filter((entry) => entry.hp > 0)
  if (skill.id === frostAmbush.skill) {
    return living.filter(({ team, slot }) => team === 'allies' && slot === state.ambush?.slot && safeSlot(state, slot) !== undefined)
  }
  if (skill.id === cisternCover.skill) {
    const allies = living.filter(({ team }) => team === 'allies')
    if (allies.length === 1) return allies
    return allies.filter(({ id }) => id !== state.cistern?.mark)
  }
  if (skill.target === 'self') return living.filter((entry) => entry.id === 'hero')
  if (skill.target === 'allies') return living.filter((entry) => entry.id === 'hero')
  if (skill.target === 'ally') return living.filter((entry) => entry.team === 'allies')
  if (skill.target === 'lowest-ally') {
    return living.filter((entry) => entry.team === 'allies')
      .sort((first, second) => first.hp * second.maxHp - second.hp * first.maxHp || first.slot - second.slot).slice(0, 1)
  }
  const enemies = living.filter((entry) => entry.team === 'enemies')
  const front = enemies.filter((entry) => entry.slot < 3)
  return skill.target === 'front' && front.length ? front : enemies
}

export function skillUsesMacula(skill: Skill): boolean {
  return Boolean(skill.abyss || skill.resource === 'macula')
}

export function skillBlocked(state: Battle, skill: Skill): string | null {
  if (state.phase !== 'player') return 'Aguarde a resolução'
  if (skill.id === frostAmbush.skill) {
    if (state.ambush?.leapAt !== state.round || state.ambush.slot === undefined) return 'Aguarde o aviso do salto'
    return availableTargets(state, skill).length ? null : 'Sem aliado para mover'
  }
  if (skill.id === cisternCover.skill) {
    return state.cistern?.strikeAt === state.round && state.cistern.mark ? null : 'Aguarde a marca da Matriarca'
  }
  if (skill.id === galleryFlood.skill) {
    if (state.flood?.gateOpened) return 'Comporta já aberta'
    return state.flood?.waveAt === state.round ? null : 'Aguarde o aviso da onda'
  }
  if (skill.id === tunnelSignal.skill) {
    if (state.signalFrequencies === undefined || !state.nucleus) return 'Desfaça os focos primeiro'
    if (state.signalFrequencies >= tunnelSignal.frequencies) return 'Sinal restabelecido'
    if (state.dungeonPulseRound === state.round) return 'Rádio bloqueado pelo pulso'
    return null
  }
  if (skill.abyss && state.abyss) return 'Abismo já ativo'
  const cooldown = state.cooldowns[skill.id] ?? 0
  if (cooldown > 0) return `${cooldown} ${cooldown === 1 ? 'rodada' : 'rodadas'} de recarga`
  if (skillUsesMacula(skill)) return state.macula < skill.cost ? 'Mácula insuficiente' : null
  if (state.energy < skill.cost) return 'Recurso insuficiente'
  return null
}

function random(state: Battle): number {
  // A full-period 32-bit LCG keeps replay independent of the renderer and Math.random.
  state.seed = (Math.imul(1664525, state.seed) + 1013904223) >>> 0
  return state.seed / 0x100000000
}

export function bastionReduction(abyss: Abyss | null, team: Team): number {
  return abyss?.classId === 'warrior' && team === 'allies'
    ? 1 - (abyss.rank === 2 ? abyssConfig.bastionDamageRankTwo : abyssConfig.bastionDamage) : 0
}

function damage(state: Battle, target: Unit, amount: number, source: string, events: BattleEvent[]): void {
  if (state.sealed && target.id === 'nucleus') {
    events.push({ kind: 'effect', target: target.id, text: 'A barreira do núcleo absorveu o golpe.' })
    return
  }
  const bastion = bastionReduction(state.abyss, target.team)
  const guard = target.id === 'hero' && target.hp <= target.maxHp * setRules.guardAt ? state.setEffects?.criticalGuard ?? 0 : 0
  const reduction = Math.min(damageConfig.maxDamageReduction, bastion + (target.damageReduction ?? 0) + guard)
  if (reduction > 0) {
    amount = Math.max(damageConfig.minimum, Math.round(amount * (1 - reduction)))
  }
  const shield = target.effects.find((effect) => effect.kind === 'shield')
  const absorbed = Math.min(amount, shield?.strength ?? 0)
  if (shield) shield.strength -= absorbed
  const hit = Math.min(target.hp, amount - absorbed)
  target.hp -= hit
  if (shield?.strength === 0) target.effects = target.effects.filter((effect) => effect !== shield)
  const blocked = absorbed > 0 ? ` (${absorbed} no escudo)` : ''
  const fallen = target.hp === 0 ? ' e caiu' : ''
  events.push({ kind: 'damage', actor: source, target: target.id, amount: hit, text: `${target.name} sofreu ${hit} de dano${blocked}${fallen}.` })
}

function heal(target: Unit, potency: number, actor: string, events: BattleEvent[]): void {
  if (target.hp <= 0) return
  const amount = Math.min(Math.round(potency), target.maxHp - target.hp)
  target.hp += amount
  events.push({ kind: 'heal', actor, target: target.id, amount, text: `${target.name} recuperou ${amount} de vida.` })
}

function applySkill(state: Battle, actor: Unit, targets: Unit[], skill: Skill, events: BattleEvent[], powerUp = 1, overcharge = false): void {
  const visual = skill.visual ?? (skill.heal ? 'heal' : actor.art === 'bowman' ? 'arrow' : 'slash')
  events.push({ kind: 'action', actor: actor.id, target: targets[0]?.id, targets: targets.map((entry) => entry.id), visual, spell: skill.id,
    ability: actor.boss && skill.name !== basicNpcSkill.name ? skill.name : undefined, text: `${actor.name} usou ${skill.name}.` })
  const sets = actor.id === 'hero' ? state.setEffects : undefined
  const supportPower = 1 + (sets?.supportPower ?? 0)
  const healingPower = powerUp * (actor.id === 'hero' ? state.mageHealing * supportPower : 1)
  let earnedCriticalEnergy = false
  for (const target of targets) {
    if (skill.damage) {
      const hunter = state.abyss?.classId === 'archer' && state.abyss.target === target.id && actor.team === 'allies'
      const mark = (target.effects.find((effect) => effect.kind === 'marked')?.strength ?? 0) + (hunter ? (state.abyss?.rank === 2 ? abyssConfig.hunterMarkRankTwo : abyssConfig.hunterMark) : 0)
      const weak = actor.effects.find((effect) => effect.kind === 'weakened')?.strength ?? 0
      const roll = random(state)
      const critical = roll < criticalChanceFor(actor)
      const rollFactor = critical ? criticalMultiplierFor(sets?.criticalDamage) : damageConfig.ordinaryBase + roll * damageConfig.ordinarySpread
      const power = actor.power * skill.damage * powerUp * (1 - weak) * rollFactor
      const inCircle = actor.id === 'hero' && state.abyss?.classId === 'mage' && (target.slot >= 3) === state.abyss.rear
      const attackBonus = (skill.cost ? sets?.paidDamage ?? 0 : sets?.basicDamage ?? 0)
        + (overcharge ? sets?.oathDamage ?? 0 : 0)
        + (target.hp <= target.maxHp * setRules.executeAt ? sets?.executeDamage ?? 0 : 0)
      const amount = Math.max(damageConfig.minimum,
        Math.round((power - target.defense * damageConfig.defenseFactor) * (1 + mark) * (inCircle ? abyssConfig.circleDamage : 1) * (1 + attackBonus)))
      const before = sets?.criticalEnergy && critical ? target.hp + shieldOf(target) : 0
      damage(state, target, amount, actor.id, events)
      if (critical) {
        if (before > target.hp + shieldOf(target)) earnedCriticalEnergy = true
        events.push({ kind: 'effect', target: target.id, text: 'Acerto crítico!' })
      }
    }
    if (skill.heal || skill.healPercent) heal(target, ((skill.heal ?? 0) + (skill.healPercent ?? 0) * target.maxHp) * healingPower, actor.id, events)
    if (skill.effect && target.hp > 0) {
      const effect = skill.effect
      const friendly = effect.kind === 'shield' || effect.kind === 'mending'
      const scaled = effect.strength * (effect.kind === 'mending' ? healingPower : effect.kind === 'shield' ? powerUp * supportPower : powerUp)
      const strength = effect.kind === 'shield' || effect.kind === 'burning' ? Math.round(scaled) : scaled
      const rounds = friendly ? effect.rounds : Math.max(effectConfig.minimumEnemyRounds, effect.rounds - Math.floor(target.resistance / effectConfig.resistancePerRound))
        + (state.glyph === 'void' && actor.id === 'hero' ? effectConfig.voidGlyphRounds : 0) + (sets?.debuffRounds ?? 0)
      target.effects = [...target.effects.filter((entry) => entry.kind !== effect.kind), { kind: effect.kind, strength, rounds }]
      events.push({ kind: 'effect', target: target.id, text: `${target.name} recebeu ${effectNames[effect.kind]}.` })
    }
  }
  if (earnedCriticalEnergy && sets?.criticalEnergy) {
    const gained = Math.min(sets.criticalEnergy, resources.energyCap - state.energy)
    if (gained > 0) {
      state.energy += gained
      events.push({ kind: 'effect', target: actor.id, text: `O acerto crítico recuperou ${gained} de recurso.` })
    }
  }
}

export function bossPhaseIndex(state: Pick<Battle, 'reinforced' | 'sealed'>, actor: Unit): 0 | 1 {
  if (!actor.boss) return 0
  if (actor.secondPhase) return 1
  const spec = bosses[actor.boss]
  const inFinalPhase = spec.change === 'reinforced' ? state.reinforced
    : spec.change === 'barrier-broken' ? !state.sealed : actor.hp * spec.layers <= actor.maxHp
  return inFinalPhase ? 1 : 0
}

export function bossMoveThisRound(state: Pick<Battle, 'round' | 'reinforced' | 'sealed'>, actor: Unit) {
  const move = actor.boss && bossMoves[actor.boss][bossPhaseIndex(state, actor)]
  return move && state.round % move.every === 0 ? move : undefined
}

function finishEvacuation(state: Battle, events: BattleEvent[]): void {
  if (state.evacuation !== 'holding') return
  state.evacuation = 'rescued'
  state.units = state.units.filter(({ id }) => id !== quarantineEvacuation.civilianId)
  events.push({ kind: 'effect', text: 'Nara entrou no carro de evacuação. O resgate está seguro.' })
}

const relayIds = new Set<string>(substationIsolation.relays.map(({ id }) => id))

function checkIsolation(state: Battle, events: BattleEvent[]): void {
  if (state.isolation?.phase === 'waiting') {
    const boss = state.units.find(({ id }) => id === 'nucleus')
    if (!boss || boss.hp * 2 > boss.maxHp) return
    state.isolation = { phase: 'overload', deadline: state.round + substationIsolation.rounds }
    for (const { id, name, slot } of substationIsolation.relays) {
      state.units.push(unit(id, name, 'wisp', 'enemies', slot, substationIsolation.stats))
      events.push({ kind: 'summon', target: id, text: `${name} entrou em sobrecarga.` })
    }
  } else if (state.isolation?.phase === 'overload' && state.units.every(({ id, hp }) => !relayIds.has(id) || hp === 0)) {
    state.isolation = { phase: 'cut' }
    events.push({ kind: 'effect', text: 'Circuito isolado. Os relés ficaram sem carga.' })
  }
}

function dischargeRelays(state: Battle, events: BattleEvent[]): void {
  const relays = state.units.filter(({ id, hp }) => hp > 0 && relayIds.has(id))
  const actor = relays[0]!
  const targets = state.units.filter(({ team, hp }) => team === 'allies' && hp > 0)
  events.push({ kind: 'action', actor: actor.id, ability: 'Descarga da Subestação', visual: 'blast',
    targets: targets.map(({ id }) => id), text: 'Os relés descarregaram na formação.' })
  for (const target of targets) {
    damage(state, target, Math.max(1, Math.round(target.maxHp * substationIsolation.dischargePerRelay * relays.length)), actor.id, events)
  }
  for (const relay of relays) relay.hp = 0
  state.isolation = { phase: 'discharged' }
}

export function battleScore(battle: Battle): BattleScore {
  return {
    rounds: battle.round, corrosion: battle.corrosion, reinforced: battle.reinforced,
    fallen: battle.units.filter(({ id, team, hp }) => id !== quarantineEvacuation.civilianId && team === 'allies' && hp === 0).length,
    rescued: battle.evacuation === 'rescued', signalRestored: battle.signalFrequencies === tunnelSignal.frequencies,
    isolated: battle.isolation?.phase === 'cut', drained: battle.flood?.gateOpened, covered: battle.cistern?.protected,
    dodged: battle.ambush?.dodged,
  }
}

function checkOutcome(state: Battle, events: BattleEvent[]): void {
  if (state.evacuation === 'holding' && state.units.find(({ id }) => id === quarantineEvacuation.civilianId)?.hp === 0) {
    state.evacuation = 'failed'
    events.push({ kind: 'effect', text: 'O resgate falhou. Ainda é possível purificar o Posto.' })
  }
  if (state.units.find((entry) => entry.id === 'hero')?.hp === 0) {
    state.phase = 'defeat'
    return
  }
  checkIsolation(state, events)
  if (state.units.every((entry) => entry.team === 'allies' || entry.hp === 0) && (state.nucleus || !isZone(state.attempt.encounter))) {
    state.phase = 'victory'
    finishEvacuation(state, events)
  } else {
    if (isZone(state.attempt.encounter) && !state.nucleus
      && state.units.every((entry) => entry.team === 'allies' || entry.hp === 0)) {
      const core = encounterBoss(state.enemyScale)!
      state.units = state.units.filter((entry) => entry.team === 'allies')
      state.units.push(spawnEnemy(core))
      if (state.attempt.floodgate) state.flood = { waveAt: state.round + 1, rear: false, gateOpened: false }
      if (state.attempt.frostAmbush) state.ambush = { leapAt: state.round + 1, dodged: false }
      if (state.attempt.cisternCover) state.cistern = { strikeAt: state.round + 1, protected: false }
      state.nucleus = true
      state.sealed = state.attempt.encounter === 'nest' || !!state.enemyScale.dungeon?.rules.barrier
      events.push({ kind: 'summon', target: 'nucleus', text: state.sealed ? 'Barreira erguida. Abra um Abismo para romper o selo.' : `${core.name} emergiu.` })
    }
    if (state.abyss?.classId === 'archer' && !state.units.some((entry) => entry.id === state.abyss?.target && entry.hp > 0)) {
      const next = state.units.filter((entry) => entry.team === 'enemies' && entry.hp > 0)
        .sort((first, second) => second.power - first.power || first.slot - second.slot)[0]!
      state.abyss.target = next.id
      events.push({ kind: 'effect', target: next.id, text: `O Firmamento marcou ${next.name}.` })
    }
    const boss = state.units.find((entry) => entry.id === 'warden')
    if (boss && boss.hp > 0 && boss.hp < boss.maxHp / 2 && !state.reinforced) {
      state.reinforced = true
      state.units.push(spawnEnemy(reinforcements(state.enemyScale)))
      events.push({ kind: 'summon', target: 'reinforcement', text: 'O Custódio invocou um vulto. Prepare-se para o Corte do Véu!' })
    }
    for (const enemy of state.units) {
      if (!enemy.boss || enemy.boss === 'gate' || !enemy.hp || enemy.secondPhase || bossPhaseIndex(state, enemy) === 0) continue
      enemy.secondPhase = true
      events.push({ kind: 'effect', target: enemy.id, text: `${enemy.name} entrou na fase ${bosses[enemy.boss].phases[1].name}.` })
      if (enemy.id === 'nucleus' && state.enemyScale.dungeon?.rules.guard) {
        state.units.push(spawnEnemy(dungeonGuard(state.enemyScale, enemy)))
        events.push({ kind: 'summon', actor: enemy.id, target: 'dungeon-guard', text: 'Um Vigia do Ritual entrou para proteger o chefe.' })
      }
    }
  }
}

export function areaTargets(state: Battle, skill: Skill, target: Unit): Unit[] {
  if (skill.target === 'allies' || skill.target === 'enemies') {
    return state.units.filter((entry) => entry.team === (skill.target === 'allies' ? 'allies' : 'enemies') && entry.hp > 0)
  }
  if (skill.target === 'row') {
    return state.units.filter((entry) => entry.team === target.team && (entry.slot < 3) === (target.slot < 3) && entry.hp > 0)
  }
  return [target]
}

export function juraCost(state: Battle, skillId: string): number {
  const hero = state.units.find((entry) => entry.id === 'hero')!
  const mastery = state.mastery[skillId]
  const branch = masteryMilestones(mastery, true)
  return Math.max(oath.minCost, Math.ceil(hero.maxHp * oath.hpFraction) - state.affinity - branch * oath.discountPerMilestone)
}

export function abyssRounds(state: Battle): number {
  return state.classId === 'mage' ? 3 : state.abyssRank + 1
}

function openAbyss(state: Battle, actor: Unit, target: Unit, targets: Unit[], skill: Skill, events: BattleEvent[]): void {
  const { classId, abyssRank: rank } = state
  const rounds = abyssRounds(state)
  state.abyss = { classId, rounds, rank, target: target.id, rear: target.slot >= 3 }
  state.macula -= skill.cost
  if (state.sealed) {
    state.sealed = false
    events.push({ kind: 'effect', target: 'nucleus', text: 'O Abismo quebrou a barreira do núcleo.' })
  }
  if (state.dungeonPulseRound !== undefined) {
    state.dungeonPulseRound = undefined
    events.push({ kind: 'effect', target: 'nucleus', text: 'O Abismo interrompeu o Pulso Ritual.' })
  }
  events.push({ kind: 'abyss-start', actor: actor.id, targets: targets.map((entry) => entry.id), visual: 'abyss', spell: skill.id, text: `${skill.name} aberto por ${rounds} rodadas.` })
  if (classId === 'warrior') {
    applySkill(state, actor, targets, { ...skill, visual: 'ward', effect: { kind: 'shield', strength: rank === 2 ? abyssConfig.bastionShieldRankTwo : abyssConfig.bastionShield, rounds } }, events)
  }
}

function nextFlood(flood: Flood, round: number): Flood {
  return { ...flood, waveAt: round + galleryFlood.interval, rear: !flood.rear }
}

function releaseFlood(state: Battle, events: BattleEvent[]): void {
  const flood = state.flood
  if (!flood || flood.waveAt !== state.round || !state.units.some(({ id, hp }) => id === 'nucleus' && hp > 0)) return
  const targets = state.units.filter(({ team, hp, slot }) => team === 'allies' && hp > 0 && (slot >= 3) === flood.rear)
  const row = flood.rear ? 'retaguarda' : 'vanguarda'
  events.push({ kind: 'action', actor: 'nucleus', visual: 'blast', ability: 'Enchente', targets: targets.map(({ id }) => id),
    text: targets.length ? `A água atingiu a ${row}.` : `A água passou pela ${row} vazia.` })
  for (const target of targets) damage(state, target, Math.max(1, Math.round(target.maxHp * galleryFlood.damageFraction)), 'nucleus', events)
  state.flood = nextFlood(flood, state.round)
}

function announceFrostAmbush(state: Battle, events: BattleEvent[]): void {
  const ambush = state.ambush
  if (!ambush || ambush.leapAt !== state.round) return
  const lince = state.units.find(({ id, hp }) => id === 'nucleus' && hp > 0)
  if (!lince) return
  const target = targetsForNpc(state, lince)[0]
  if (!target) return
  state.ambush = { ...ambush, slot: target.slot }
  events.push({ kind: 'effect', actor: lince.id, target: target.id, text: `O Lince do Degelo mira onde ${target.name} está.` })
}

function resolveFrostAmbush(state: Battle, actor: Unit, ambush: Ambush, events: BattleEvent[]): void {
  const target = state.units.find(({ slot, team, hp }) => slot === ambush.slot && team === 'allies' && hp > 0)
  state.ambush = { leapAt: state.round + frostAmbush.interval, dodged: ambush.dodged || (!!ambush.moved && !target) }
  if (target) {
    applySkill(state, actor, [target], { ...basicNpcSkill, id: 'ambush-leap', name: 'Salto de Emboscada',
      visual: 'slash', damage: frostAmbush.leapPower }, events)
    return
  }
  events.push({ kind: 'action', actor: actor.id, ability: 'Salto de Emboscada', text: 'O Lince do Degelo saltou sobre a posição vazia.' })
  if (!ambush.moved) return
  const mark = actor.effects.find(({ kind }) => kind === 'marked')
  actor.effects = [...actor.effects.filter(({ kind }) => kind !== 'marked'), { kind: 'marked',
    strength: Math.max(mark?.strength ?? 0, frostAmbush.exposure), rounds: Math.max(mark?.rounds ?? 0, frostAmbush.exposureRounds) }]
  events.push({ kind: 'effect', target: actor.id, text: 'Emboscada evitada. O Lince ficou exposto.' })
}

function resolveCisternStrike(state: Battle, events: BattleEvent[]): void {
  const cistern = state.cistern
  if (!cistern?.mark || cistern.strikeAt !== state.round || !state.units.some(({ id, hp }) => id === 'nucleus' && hp > 0)) return
  const target = state.units.find(({ id, hp }) => id === (cistern.cover ?? cistern.mark) && hp > 0)
  state.cistern = { strikeAt: state.round + cisternCover.interval, protected: cistern.protected }
  if (!target) {
    events.push({ kind: 'effect', actor: 'nucleus', text: 'A marca se desfez quando seu alvo caiu.' })
    return
  }
  events.push({ kind: 'action', actor: 'nucleus', visual: 'hex', ability: 'Estouro de Escamas', targets: [target.id],
    text: `As escamas explodiram sobre ${target.name}.` })
  const multiplier = cistern.cover ? cisternCover.coveredDamage : 1
  damage(state, target, Math.max(1, Math.round(target.maxHp * cisternCover.damageFraction * multiplier)), 'nucleus', events)
  if (cistern.cover && target.hp > 0) {
    state.cistern.protected = true
    events.push({ kind: 'effect', target: target.id, text: 'Cobertura bem-sucedida.' })
  }
}

function announceCisternStrike(state: Battle, events: BattleEvent[]): void {
  const cistern = state.cistern
  if (!cistern || cistern.strikeAt !== state.round) return
  const boss = state.units.find(({ id, hp }) => id === 'nucleus' && hp > 0)
  if (!boss) return
  const target = targetsForNpc(state, boss)[0]
  if (!target) return
  state.cistern = { ...cistern, mark: target.id }
  events.push({ kind: 'effect', actor: boss.id, target: target.id, text: `A Matriarca marcou ${target.name} para o Estouro de Escamas.` })
}

export function initiative(state: Battle): Unit[] {
  const leaderBonus = state.units.find((unit) => unit.id === 'hero')?.speedBonus ?? 0
  const cap = balance.equipment.percentScaling.speedBonus.totalCap
  const effective = (unit: Unit) => {
    const speedBonus = Math.min(cap, (unit.speedBonus ?? 0) + (unit.team === 'allies' ? leaderBonus : 0))
    const penalty = state.abyss?.classId === 'mage' && unit.team === 'enemies'
      && (unit.slot >= 3) === state.abyss.rear ? abyssConfig.circleInitiativePenalty : 0
    return unit.speed * (1 + speedBonus) - penalty
  }
  return state.units.filter((entry) => entry.id !== 'hero' && entry.id !== quarantineEvacuation.civilianId && !relayIds.has(entry.id) && entry.hp > 0)
    .sort((first, second) => effective(second) - effective(first) || first.id.localeCompare(second.id, 'en'))
}

export function playerAction(previous: Battle, skillId: string, targetId: string, overcharge = false): Transition {
  const skill = previous.skills.find((entry) => entry.id === skillId)
  if (!skill || skillBlocked(previous, skill)) throw new Error('Esta habilidade está indisponível.')
  if (!availableTargets(previous, skill).some((entry) => entry.id === targetId)) throw new Error('Alvo inválido.')
  const state = clone(previous)
  const actor = state.units.find((entry) => entry.id === 'hero')!
  const target = state.units.find((entry) => entry.id === targetId)!
  const targets = areaTargets(state, skill, target)
  const events: BattleEvent[] = []
  if (overcharge) {
    const cost = juraCost(state, skillId)
    if (!state.jurasUnlocked || skillUsesMacula(skill) || !skill.cost || actor.hp <= cost || state.corrosion >= oath.maxCorrosion) throw new Error('Jura Profana indisponível.')
    actor.hp -= cost
    state.corrosion++
    events.push({ kind: 'jura', actor: actor.id, target: actor.id, text: `Jura Profana: −${cost} Vida, Corrosão Interna ${state.corrosion}/${oath.maxCorrosion}.` })
  }
  state.phase = 'resolution'
  if (skill.cooldown) state.cooldowns[skill.id] = skill.cooldown + 1
  if (skill.id === galleryFlood.skill && state.flood) {
    state.flood = { ...nextFlood(state.flood, state.round), gateOpened: true }
    const boss = state.units.find(({ id }) => id === 'nucleus')!
    const mark = boss.effects.find(({ kind }) => kind === 'marked')
    if (!mark || mark.strength < galleryFlood.exposure || (mark.strength === galleryFlood.exposure && mark.rounds < galleryFlood.exposureRounds)) {
      boss.effects = [...boss.effects.filter(({ kind }) => kind !== 'marked'),
        { kind: 'marked', strength: galleryFlood.exposure, rounds: galleryFlood.exposureRounds }]
    }
    events.push({ kind: 'effect', actor: actor.id, target: boss.id, text: 'A água escoou pela comporta. O Patriarca ficou exposto.' })
  } else if (skill.id === frostAmbush.skill && state.ambush) {
    target.slot = safeSlot(state, target.slot)!
    state.ambush = { ...state.ambush, moved: true }
    events.push({ kind: 'effect', actor: actor.id, target: target.id, text: `${target.name} saiu da rota do salto.` })
  } else if (skill.id === cisternCover.skill && state.cistern) {
    state.cistern = { ...state.cistern, cover: target.id }
    events.push({ kind: 'effect', actor: actor.id, target: target.id, text: `${target.name} se preparou para receber as escamas.` })
  } else if (skill.id === tunnelSignal.skill) {
    const count = (state.signalFrequencies ?? 0) + 1
    state.signalFrequencies = count
    if (shieldOf(actor) < tunnelSignal.coverShield) {
      actor.effects = [...actor.effects.filter(({ kind }) => kind !== 'shield'),
        { kind: 'shield', strength: tunnelSignal.coverShield, rounds: 1 }]
    }
    events.push({ kind: 'effect', actor: actor.id, text: count === tunnelSignal.frequencies
      ? 'A transmissão chegou à Central.' : `Frequência estabilizada. ${count}/${tunnelSignal.frequencies}.` })
  } else if (skill.abyss) {
    openAbyss(state, actor, target, targets, skill, events)
  } else {
    if (skillUsesMacula(skill)) state.macula -= skill.cost
    else {
      state.energy = Math.min(resources.energyCap, state.energy - skill.cost + (skill.energy ?? 0))
      if (state.jurasUnlocked) state.macula = Math.min(resources.maculaCap, state.macula + (overcharge ? resources.maculaPerOath : resources.maculaPerAction))
    }
    const potency = skillPotencyFor(state.mastery[skillId], overcharge)
    applySkill(state, actor, targets, skill, events, potency, overcharge)
  }
  checkOutcome(state, events)
  state.queue = initiative(state).map((entry) => entry.id)
  return { state, events }
}

function targetsForNpc(state: Battle, actor: Unit): Unit[] {
  const opponents = state.units.filter((entry) => entry.team !== actor.team && entry.hp > 0)
  if (state.evacuation === 'holding' && actor.id === quarantineEvacuation.focusId) {
    const civilian = opponents.find(({ id }) => id === quarantineEvacuation.civilianId)
    if (civilian) return [civilian]
  }
  const front = opponents.filter((entry) => entry.slot < 3)
  if (actor.art === 'frostcat') {
    const rear = opponents.filter((entry) => entry.slot >= 3)
    if (rear.length) return rear.sort((first, second) => first.hp - second.hp)
  }
  if (actor.art === 'moth') return opponents.sort((first, second) => first.defense - second.defense)
  const preferred = actor.art === 'wisp' || actor.art === 'bowman' || front.length === 0 ? opponents : front
  return preferred.sort((first, second) => first.hp - second.hp || first.slot - second.slot)
}

function applyBindingTurn(state: Battle, actor: Unit, id: BoundCurseId, enemies: Unit[], events: BattleEvent[]): void {
  const curse = boundCurses[id]
  const ready = (state.round - 1) % curse.cadence === 0
  if (ready && curse.protects) {
    const ally = state.units.filter((entry) => entry.team === actor.team && entry.hp > 0 && entry.id !== actor.id && !shieldOf(entry))
      .sort((first, second) => first.hp / first.maxHp - second.hp / second.maxHp || first.slot - second.slot)[0]
    if (ally) {
      const strength = curse.technique.effect.strength + 2 * ((actor.bindingRank ?? 1) - 1)
      applySkill(state, actor, [ally], { ...curse.technique, effect: { ...curse.technique.effect, strength } }, events)
      return
    }
  }
  const skill = ready && !curse.protects ? curse.technique : curse.attack
  applySkill(state, actor, enemies.slice(0, 1), skill, events)
}

export function advanceBattle(previous: Battle): Transition {
  if (previous.phase !== 'resolution') throw new Error('A batalha não está em resolução.')
  const state = clone(previous)
  const events: BattleEvent[] = []
  const actorId = state.queue.shift()
  if (actorId) {
    const actor = state.units.find((entry) => entry.id === actorId)
    if (actor?.hp && actor.id === 'nucleus' && state.ambush?.leapAt === state.round && state.ambush.slot !== undefined) {
      resolveFrostAmbush(state, actor, state.ambush, events)
      checkOutcome(state, events)
      return { state, events }
    }
    // The telegraphed strike replaces the Matriarch's regular action on marked rounds.
    if (actor && actor.hp > 0 && !(actor.id === 'nucleus' && state.cistern?.mark && state.cistern.strikeAt === state.round)) {
      const targets = targetsForNpc(state, actor)
      const wounded = state.units.find((entry) => entry.team === actor.team && entry.id !== actor.id && entry.hp > 0 && entry.hp < entry.maxHp * 0.33)
      if (targets[0]?.id === quarantineEvacuation.civilianId && actor.id === quarantineEvacuation.focusId && state.evacuation === 'holding') {
        applySkill(state, actor, targets, { ...basicNpcSkill, name: 'Investida contra a socorrista', visual: 'hex', damage: quarantineEvacuation.strikeMultiplier }, events)
      } else if (isBoundCurse(actor.art)) {
        applyBindingTurn(state, actor, actor.art, targets, events)
      } else if (actor.boss) {
        const move = bossMoveThisRound(state, actor)
        if (!move) applySkill(state, actor, targets.slice(0, 1), basicNpcSkill, events)
        else {
          const target = targets[0]!
          const selected = move.skill.target === 'self' ? [actor] : actor.boss === 'gate'
            ? targets.slice(0, 2) : areaTargets(state, move.skill, target)
          applySkill(state, actor, selected, move.skill, events)
        }
      } else if (actor.art === 'rootbound' && state.round % 2 === 0) {
        applySkill(state, actor, targets.slice(0, 1), { ...basicNpcSkill, name: 'Raízes Afogadas', visual: 'hex',
          damage: 0.85, effect: { kind: 'weakened', strength: 0.26, rounds: 2 } }, events)
      } else if (actor.art === 'moth' && state.round % 2 === 1) {
        applySkill(state, actor, targets.slice(0, 1), { ...basicNpcSkill, name: 'Escamas do Abismo', visual: 'hex',
          damage: 0.75, effect: { kind: 'marked', strength: 0.25, rounds: 2 } }, events)
      } else if (actor.art === 'glacier' && state.round % 3 === 0) {
        applySkill(state, actor, [actor], { ...basicNpcSkill, name: 'Muralha Glacial', visual: 'ward',
          damage: 0, effect: { kind: 'shield', strength: 25, rounds: 2 } }, events)
      } else if (actor.art === 'frostcat') {
        applySkill(state, actor, targets.slice(0, 1), { ...basicNpcSkill, name: 'Salto de Geada', damage: 1.12 }, events)
      } else if (actor.art === 'wisp' && wounded && state.round % 2 === 0) {
        applySkill(state, actor, [wounded], { ...basicNpcSkill, name: 'Sopro do Véu', damage: 0, heal: 13 }, events)
      } else {
        applySkill(state, actor, targets.slice(0, 1), basicNpcSkill, events)
      }
    }
    checkOutcome(state, events)
    return { state, events }
  }
  resolveCisternStrike(state, events)
  for (const entry of state.units) {
    if (entry.hp <= 0) continue
    for (const effect of entry.effects) {
      if (effect.kind === 'burning') damage(state, entry, effect.strength, entry.id, events)
      if (effect.kind === 'mending') heal(entry, entry.maxHp * effect.strength, 'hero', events)
      effect.rounds--
    }
    entry.effects = entry.effects.filter((effect) => effect.rounds > 0)
  }
  if (state.abyss) {
    if (state.abyss.classId === 'mage') {
      const affected = state.units.filter((entry) => entry.hp > 0 && entry.team === 'enemies' && (entry.slot >= 3) === state.abyss?.rear)
      if (affected.length) events.push({ kind: 'action', actor: 'hero', visual: 'blast', spell: 'void-pulse', targets: affected.map((entry) => entry.id), text: 'O Círculo do Vazio pulsa.' })
      for (const entry of affected) damage(state, entry, (state.abyss.rank === 2 ? abyssConfig.circlePulseRankTwo : abyssConfig.circlePulse) + state.magePulse, 'hero', events)
    }
    state.abyss.rounds--
    if (state.abyss.rounds === 0) {
      events.push({ kind: 'abyss-end', text: `${abyssSpecs[state.abyss.classId].name} se desfez.` })
      state.abyss = null
    }
  }
  const hero = state.units.find((entry) => entry.id === 'hero')!
  if (state.corrosion > 0) {
    const harm = Math.min(hero.hp, state.corrosion * oath.corrosionDamage)
    hero.hp -= harm
    events.push({ kind: 'damage', target: 'hero', amount: harm, text: `Corrosão Interna causou ${harm} de dano.` })
  }
  if (hero.hp > 0) releaseFlood(state, events)
  const ritual = state.enemyScale.dungeon?.rules
    ?? (state.attempt.encounter === 'hollow' && (state.attempt.challenge || state.attempt.signal) ? balance.dungeons.difficulties.nightmare : undefined)
  const ritualBoss = ritual?.pulseEvery && !state.sealed && state.units.find(({ id, hp }) => id === 'nucleus' && hp > 0)
  if (ritualBoss && ritual) {
    if (state.dungeonPulseRound === state.round) {
      state.dungeonPulseRound = undefined
      const targets = state.units.filter((unit) => unit.team === 'allies' && unit.hp > 0)
      events.push({ kind: 'action', actor: ritualBoss.id, visual: 'blast', spell: 'dungeon-pulse', ability: 'Pulso Ritual',
        targets: targets.map(({ id }) => id), text: `${ritualBoss.name} liberou o Pulso Ritual.` })
      for (const target of targets) damage(state, target, Math.max(1, Math.round(target.maxHp * ritual.pulseHp)), ritualBoss.id, events)
    } else if (state.round % ritual.pulseEvery === 0) {
      state.dungeonPulseRound = state.round + 1
      events.push({ kind: 'effect', target: ritualBoss.id, text: 'Pulso Ritual anunciado. Use um Abismo para interromper.' })
    }
  }
  checkOutcome(state, events)
  if (state.phase === 'resolution' && state.isolation?.phase === 'overload' && state.round >= state.isolation.deadline) {
    dischargeRelays(state, events)
    checkOutcome(state, events)
  }
  if (state.phase === 'resolution') {
    if (state.round >= quarantineEvacuation.rounds) finishEvacuation(state, events)
    const allyHeal = state.setEffects?.allyHeal
    if (allyHeal) {
      const wounded = state.units.filter((unit) => unit.team === 'allies' && unit.id !== 'hero' && unit.hp > 0 && unit.hp < unit.maxHp)
        .sort((first, second) => first.hp / first.maxHp - second.hp / second.maxHp || first.slot - second.slot)[0]
      if (wounded) heal(wounded, Math.max(1, wounded.maxHp * allyHeal), hero.id, events)
    }
    state.round++
    announceCisternStrike(state, events)
    announceFrostAmbush(state, events)
    state.energy = Math.min(resources.energyCap, state.energy + resources.energyPerRound + (state.setEffects?.roundEnergy ?? 0))
    for (const key of Object.keys(state.cooldowns)) state.cooldowns[key] = Math.max(0, (state.cooldowns[key] ?? 0) - 1)
    state.phase = 'player'
    events.push({ kind: 'round', text: `Rodada ${state.round}. Escolha sua habilidade.` })
  }
  return { state, events }
}
