import { quarantineEvacuation, tunnelSignal } from '../content/campaign'
import { encounters, skillsByClass, type EncounterId } from '../content/adventure'
import { balance } from '../content/balance'
import { isBoundCurse } from '../content/bindings'
import { classIds } from '../content/classes'
import { isDungeonDifficulty } from '../content/dungeon-modes'
import { isEquipmentSet } from '../content/equipment-sets'
import { isEquipmentRate } from '../content/rarities'
import { advanceBattle, availableTargets, playerAction, skillBlocked, startBattle, type Battle, type BattleEvent } from '../domain/battle'
import { bindCurse } from '../domain/bindings'
import { exchangeCore, isZone, redeemEnergy, sweepZone } from '../domain/campaign'
import { harvestFarm, improveBuilding, isBuildingId, updateCity } from '../domain/city'
import { fulfillCommission, pinCommission } from '../domain/commissions'
import { craftRelic, type CraftMethod } from '../domain/crafting'
import { exchangeDungeonSeal } from '../domain/dungeons'
import { evolveEquipment, transferEquipment } from '../domain/equipment-migration'
import { claimLogin, earnAppearance, openSeason, spinAltar } from '../domain/events'
import { rebaseXp, xpThresholds, validXpBasis } from '../domain/experience'
import { isMageNode, resetMageTree, toggleMageSlot, trainMageNode } from '../domain/mage'
import { materialActions, workMaterial } from '../domain/materials'
import { saleDetails, sellRelic } from '../domain/merchant'
import { battleCreditTerms, decodeProfile, equip, expandRelicary, hire, isProfile, isTroop, moveRecruit, newProfile, settleAttempt, startAttempt, trainRecruit, type Profile } from '../domain/profile'
import { attuneRelic, chooseLineage, chooseMastery, dismantleRelic, dismantleRelics, equipped, findRelic, gradeRelic, isGearSlot, isGlyph, isLineage, isPath, isPin, isRelicId, lockRelic, markRelicSet, organizeRelics, removePin, setPin, toggleGlyph, trainMastery, type Relicary } from '../domain/relicary'
import { smithingAction, smithRelic } from '../domain/smithing'
import { strengthenRelic } from '../domain/strengthening'
import { isAppearance, wearAppearance } from '../domain/wardrobe'
import { flag, identifier, integer, ProgressionError, type ProgressionCommand } from './progression-command'

import { creditQuote } from '../domain/economy'
import type { LootAward } from '../domain/loot'
import { grantCoopReward, type CoopReward } from './coop-reward'
import type { RelicId } from '../content/relics'

interface CampaignState {
  version: 1
  rules: string
  xpBasis: readonly number[]
  profile: Profile
  battle: Battle | null
}

type Outcome = {
  kind: string; encounter?: EncounterId; starterEquipped?: true; success?: boolean; rank?: number; phase?: Battle['phase']; gold?: number; xp?: number; events?: BattleEvent[]
  finalBattle?: BattleDisplay; dailyLoss?: number; capacityLoss?: number; awards?: LootAward[]; message?: string
  activity?: { creditDelta: number; acquired: RelicId[]; focus?: RelicId }
}
export type CampaignOutcome = Outcome
export type BattleDisplay = Omit<Battle, 'seed' | 'attempt'> & { attempt: Omit<Battle['attempt'], 'seed'> }

function battleDisplay(battle: Battle): BattleDisplay {
  const display = { ...battle, seed: undefined, attempt: { ...battle.attempt, seed: undefined } }
  return display
}
const methods: readonly CraftMethod[] = ['standard', 'regional', 'fragments', 'signature']
const missing = (message: string): never => { throw new ProgressionError(400, message) }

export function readCampaignState(raw: string): CampaignState {
  const stored = JSON.parse(raw) as CampaignState
  if (stored?.version !== 1 || !validXpBasis(stored.xpBasis) || typeof stored.rules !== 'string') {
    throw new Error('Formato da campanha online incompatível.')
  }
  const saved = stored.profile
  if (!saved?.hero || !Number.isSafeInteger(saved.hero.xp) || saved.hero.xp < 0) throw new Error('Campanha online inválida.')
  const battle = stored.battle
  if (!!saved.pending !== !!battle || (battle && (battle.phase !== 'player' || battle.attempt.id !== saved.pending?.id
      || battle.attempt.seed !== saved.pending.seed || battle.attempt.encounter !== saved.pending.encounter))) {
    throw new Error('Campanha online inválida.')
  }
  return stored
}

export function decodeCampaign(raw: string | CampaignState): CampaignState {
  const stored = typeof raw === 'string' ? readCampaignState(raw) : raw
  const saved = stored.profile
  const profile = decodeProfile({ ...saved, hero: { ...saved.hero, xp: rebaseXp(saved.hero.xp, stored.xpBasis) } })
  if (!profile) throw new Error('Campanha online inválida.')
  return { ...stored, profile, rules: stored.battle ? stored.rules : balance.revision, xpBasis: xpThresholds() }
}

function attemptOptions(args: ProgressionCommand['args']) {
  const encounter = args.encounter
  if (typeof encounter !== 'string' || !Object.hasOwn(encounters, encounter)) return missing('Encontro desconhecido.')
  const challenge = flag(args.challenge)
  const difficulty = args.difficulty
  if (difficulty !== undefined && !isDungeonDifficulty(difficulty)) return missing('Dificuldade inválida.')
  const tier = args.tier === undefined ? undefined : integer(args.tier, 1, balance.equipment.tiers.length)
  const teamSize = args.teamSize === undefined ? undefined : integer(args.teamSize, 2, 4)
  if ((teamSize !== undefined && encounter !== 'nest') || (challenge && !isZone(encounter))) return missing('Opção de encontro inválida.')
  return { encounter: encounter as EncounterId, options: { challenge, evacuation: flag(args.evacuation), signal: flag(args.signal), difficulty, tier, teamSize } }
}

export function applyProgression(current: CampaignState | null, command: ProgressionCommand, now: number, random: () => number, coopReward?: CoopReward) {
  const { kind, args } = command
  const outcome: Outcome = { kind }
  let profile: Profile
  let battle = current?.battle ?? null
  if (kind === 'create') {
    if (current) throw new ProgressionError(409, 'Esta conta já possui uma campanha online.')
    const classId = classIds.find((entry) => entry === args.classId)
    const { name, presentation } = args
    if (!classId || typeof name !== 'string' || name.length > 48 || (presentation !== 'masculine' && presentation !== 'feminine')) {
      return missing('Nome, classe ou aparência inválidos.')
    }
    profile = newProfile(name, classId, presentation)
  } else {
    if (!current) throw new ProgressionError(409, 'Crie a campanha da conta primeiro.')
    profile = updateCity(current.profile, now)
    if (battle && kind !== 'turn' && kind !== 'abandon') throw new ProgressionError(409, 'Conclua o encontro atual.')
    if (kind === 'start') {
      const { encounter, options } = attemptOptions(args)
      profile = startAttempt(profile, encounter, random(), options)
      battle = startBattle(profile)
      outcome.phase = battle.phase
      outcome.encounter = encounter
    } else if (kind === 'coop-reward') {
      if (!coopReward || coopReward.run !== args.run) throw new ProgressionError(403, 'Esta vitória não está disponível para esta conta.')
      const granted = grantCoopReward(profile, coopReward, now, random())
      outcome.xp = granted.xp
      outcome.awards = granted.awards
      profile = granted.profile
    } else if (kind === 'track-item') {
      if (!isRelicId(args.item)) return missing('Equipamento inválido.')
      if (profile.relicary.relics.some(({ id }) => id === args.item)) return missing('Este equipamento já está no Relicário.')
      outcome.activity = { creditDelta: 0, acquired: [], focus: args.item }
    } else if (kind === 'turn' || kind === 'abandon') {
      if (!battle || battle.attempt.id !== integer(args.attempt, 1, Number.MAX_SAFE_INTEGER)) {
        throw new ProgressionError(409, 'A tentativa solicitada já foi encerrada ou mudou.')
      }
      outcome.encounter = battle.attempt.encounter
      if (kind === 'abandon') {
        profile = settleAttempt(profile, battle.attempt, 'defeat', now)
        battle = null
        outcome.phase = 'defeat'
      } else {
        if (current.rules !== balance.revision) throw new ProgressionError(409, 'A revisão do combate ficou indisponível. Encerre a tentativa para continuar.')
        const turn = playerAction(battle, identifier(args.skill), identifier(args.target), flag(args.overcharge))
        battle = turn.state
        const events = [...turn.events]
        for (let steps = 0; battle.phase === 'resolution' && steps < 40; steps++) {
          const next = advanceBattle(battle)
          battle = next.state
          events.push(...next.events)
        }
        if (battle.phase === 'resolution') throw new ProgressionError(503, 'O servidor não concluiu a rodada.')
        outcome.phase = battle.phase
        outcome.events = events.slice(-45)
        if (battle.phase === 'victory' || battle.phase === 'defeat') {
          const { round, corrosion, units, reinforced } = battle
          if (battle.phase === 'victory') {
            const { nominal, budget } = battleCreditTerms(profile, battle.attempt)
            const { dailyLoss, capacityLoss } = creditQuote(profile, nominal, now, budget)
            Object.assign(outcome, { dailyLoss, capacityLoss })
          }
          outcome.finalBattle = battleDisplay(battle)
          const result = settleAttempt(profile, battle.attempt, battle.phase, now, {
            rounds: round, corrosion, reinforced, rescued: battle.evacuation === 'rescued',
            signalRestored: battle.signalFrequencies === tunnelSignal.frequencies,
            fallen: units.filter(({ id, team, hp }) => id !== quarantineEvacuation.civilianId && team === 'allies' && hp === 0).length,
          })
          outcome.gold = result.gold - profile.gold
          outcome.xp = result.hero.xp - profile.hero.xp
          profile = result
          battle = null
        }
      }
    } else {
      if (!profile.completed.includes('ruins')) throw new ProgressionError(409, 'Conclua a Estação Aurora primeiro.')
      profile = atBase(profile, kind, args, now, random, outcome)
    }
  }
  if (current && !outcome.activity) {
    const previous = new Map(current.profile.relicary.relics.map(({ key, id }) => [key, id]))
    const acquired = [...new Set(profile.relicary.relics.filter(({ key, id }) => previous.get(key) !== id).map(({ id }) => id))]
    outcome.activity = { creditDelta: profile.gold - current.profile.gold, acquired }
  }
  profile = { ...profile, revision: `online-${command.expected + 1}` }
  if (!isProfile(profile) || !!profile.pending !== !!battle) throw new ProgressionError(503, 'O estado calculado não pôde ser salvo.')
  return { next: { version: 1, rules: balance.revision, xpBasis: xpThresholds(), profile, battle } satisfies CampaignState, outcome }
}

function atBase(profile: Profile, kind: ProgressionCommand['kind'], args: ProgressionCommand['args'], now: number, random: () => number, outcome: Outcome): Profile {
  const key = () => identifier(args.key, 60)
  const fromBag = (relicary: Relicary) => ({ ...profile, relicary })
  const stockId = () => identifier(args.item)
  const troop = () => isTroop(args.troop) ? args.troop : missing('Tropa inválida.')
  const node = () => isMageNode(args.node) ? args.node : missing('Habilidade inválida.')
  const tier = () => integer(args.tier, 1, balance.equipment.tiers.length)
  const skill = () => skillsByClass[profile.hero.classId].find(({ id }) => id === args.skill)?.id ?? missing('Maestria indisponível.')
  switch (kind) {
    case 'craft': {
      const method = methods.find((entry) => entry === args.method)
      if (!isRelicId(args.item) || !method) return missing('Receita inválida.')
      return craftRelic(profile, args.item, method)
    }
    case 'strengthen': {
      const attempt = strengthenRelic(profile, key(), () => random() / 0x100000000)
      outcome.success = attempt.success
      outcome.rank = attempt.rank
      return attempt.profile
    }
    case 'material': {
      const operation = materialActions.find((entry) => entry === args.action)
      if (!operation) return missing('Conversão indisponível.')
      const result = workMaterial(profile, stockId(), operation, now)
      outcome.message = result.message
      return result.profile
    }
    case 'equip': {
      const { slot } = args
      if (slot !== undefined && !isGearSlot(slot) && !isTroop(slot)) return missing('Slot inválido.')
      const item = findRelic(profile.relicary, key())
      const next = equip(profile, item.key, slot)
      if (item.id === 'dawn-brooch' && !equipped(profile.relicary, item.key) && equipped(next.relicary, item.key)) outcome.starterEquipped = true
      return next
    }
    case 'sell': {
      const item = findRelic(profile.relicary, key())
      return sellRelic(profile, item.key, saleDetails(profile, item, now).price, now)
    }
    case 'dissolve': return fromBag(dismantleRelic(profile.relicary, key()))
    case 'bulk-dissolve': return fromBag(dismantleRelics(profile.relicary))
    case 'expand-bag': return expandRelicary(profile)
    case 'smith': {
      const operation = typeof args.operation === 'string' && args.operation.length < 35 ? smithingAction(args.operation) : undefined
      return operation ? smithRelic(profile, key(), operation) : missing('Operação da Forja inválida.')
    }
    case 'evolve': return isRelicId(args.item) ? evolveEquipment(profile, key(), args.item) : missing('Equipamento inválido.')
    case 'transfer': return transferEquipment(profile, key(), identifier(args.target, 60))
    case 'grade': return fromBag(gradeRelic(profile.relicary, key()))
    case 'lock': return fromBag(lockRelic(profile.relicary, key()))
    case 'set-mark': return args.mark === 'original' || isEquipmentSet(args.mark)
      ? fromBag(markRelicSet(profile.relicary, key(), args.mark === 'original' ? undefined : args.mark)) : missing('Sigilo inválido.')
    case 'glyph': return isGlyph(args.item) ? fromBag(toggleGlyph(profile.relicary, args.item, flag(args.remove))) : missing('Glifo inválido.')
    case 'lineage': return isLineage(args.lineage) ? fromBag(chooseLineage(profile.relicary, args.lineage)) : missing('Linhagem inválida.')
    case 'train-mastery': return fromBag(trainMastery(profile.relicary, skill()))
    case 'choose-mastery': return (args.rank === 5 || args.rank === 10) && isPath(args.path)
      ? fromBag(chooseMastery(profile.relicary, skill(), args.rank, args.path)) : missing('Ramo de maestria inválido.')
    case 'pin-place': return isPin(args.pin) ? fromBag(setPin(profile.relicary, key(), args.pin)) : missing('Gema inválida.')
    case 'pin-remove': return fromBag(removePin(profile.relicary, key(), integer(args.index, 0, 15)))
    case 'attune': return isEquipmentRate(args.rate) ? fromBag(attuneRelic(profile.relicary, key(), args.rate)) : missing('Sintonia inválida.')
    case 'pin-commission': {
      if (!isDungeonDifficulty(args.difficulty) || !isRelicId(args.item)) return missing('Encomenda inválida.')
      const next = pinCommission(profile, tier(), args.difficulty, args.item)
      if (!profile.relicary.relics.some(({ id }) => id === args.item)) {
        outcome.activity = { creditDelta: 0, acquired: [], focus: args.item }
      }
      return next
    }
    case 'clear-commission': return { ...profile, gearGoal: undefined }
    case 'commission': return isDungeonDifficulty(args.difficulty) && isRelicId(args.item)
      ? fulfillCommission(profile, tier(), args.difficulty, args.item) : missing('Encomenda inválida.')
    case 'exchange-seals': {
      const result = exchangeDungeonSeal(profile, tier())
      outcome.message = result.message
      return result.profile
    }
    case 'improve': return isBuildingId(args.building) ? improveBuilding(profile, args.building, now) : missing('Instalação inválida.')
    case 'harvest': return harvestFarm(profile, now)
    case 'hire': return hire(profile, troop())
    case 'train': return trainRecruit(profile, troop())
    case 'move': return moveRecruit(profile, troop(), integer(args.slot, 0, 5))
    case 'organize': return fromBag(organizeRelics(profile.relicary))
    case 'season': return openSeason(profile, now)
    case 'login': return claimLogin(profile, now)
    case 'sweep': return isZone(args.zone) ? sweepZone(profile, args.zone, now) : missing('Zona inválida.')
    case 'energy': return redeemEnergy(profile, now)
    case 'exchange-core': return isLineage(args.lineage) ? exchangeCore(profile, args.lineage) : missing('Núcleo inválido.')
    case 'train-mage': return trainMageNode(profile, node())
    case 'slot-mage': return toggleMageSlot(profile, node())
    case 'reset-mage': return resetMageTree(profile)
    case 'bind-curse': return args.curse === 'none' || isBoundCurse(args.curse)
      ? bindCurse(profile, args.curse === 'none' ? null : args.curse) : missing('Maldição inválida.')
    case 'spin': return spinAltar(profile, now, random() / 0x100000000)
    case 'wear-style': return isAppearance(args.style) && (args.slot === 'looks' || args.slot === 'stats')
      ? { ...profile, wardrobe: wearAppearance(profile.wardrobe, args.style, args.slot) } : missing('Indumentária inválida.')
    case 'earn-style': return isAppearance(args.style) ? earnAppearance(profile, args.style, now) : missing('Indumentária inválida.')
    default: return missing('Operação indisponível.')
  }
}

export function viewCampaign(state: CampaignState) {
  const { profile, battle, rules } = state
  const pending = profile.pending
  const loot = profile.loot && { ...profile.loot, history: profile.loot.history.map(({ context, ...receipt }) => ({
    ...receipt, context: { heroLevel: context.heroLevel, tier: context.tier, difficulty: context.difficulty, first: context.first },
  })) }
  return { rules, profile: { ...profile, loot, pending: pending && {
    id: pending.id, encounter: pending.encounter, tier: pending.tier, difficulty: pending.difficulty, challenge: pending.challenge, evacuation: pending.evacuation, signal: pending.signal, teamSize: pending.teamSize,
  } }, battle: battle && { round: battle.round, energy: battle.energy, macula: battle.macula, sealed: battle.sealed,
    units: battle.units.map(({ id, team, name, hp, maxHp, slot, art, effects }) => ({ id, team, name, hp, maxHp, slot, art, effects })),
    display: battleDisplay(battle),
    skills: battle.skills.map((skill) => ({ id: skill.id, name: skill.name, blocked: skillBlocked(battle, skill), targets: availableTargets(battle, skill).map(({ id }) => id) })),
  } }
}
