import { expect, it } from 'vitest'
import { balance, parseBalanceConfig } from '../src/content/balance'
import { dungeonDifficulties, type DungeonDifficulty } from '../src/content/dungeon-modes'
import { dungeonLevel, dungeonRoute, dungeonRoutes } from '../src/content/dungeons'
import { materialOrigins } from '../src/content/material-sources'
import { advanceBattle, playerAction, startBattle } from '../src/domain/battle'
import { dungeonBlock, dungeonRewardQuote, dungeonSelection, exchangeDungeonSeal } from '../src/domain/dungeons'
import { encounterBoss, encounterScale } from '../src/domain/enemy-scaling'
import { xpAtLevel } from '../src/domain/experience'
import { battleLootTables, dungeonGearOdds, dungeonItemChance, rollDungeonEquipment } from '../src/domain/loot'
import { rarityRank } from '../src/content/rarities'
import { decodeProfile, newProfile, settleAttempt, startAttempt, type Profile } from '../src/domain/profile'
import { dungeonsView } from '../src/ui/dungeons'
import { randomStream } from './support/balance-random'

function hero(level = 10): Profile {
  const profile = newProfile('Iara', 'warrior', 'feminine')
  return { ...profile, completed: ['ruins', 'gate'], hero: { ...profile.hero, xp: xpAtLevel(level) } }
}

function select(tier: number, difficulty: DungeonDifficulty) {
  return { encounter: dungeonRoute(tier)!.zone, tier, difficulty }
}

function enter(profile: Profile, tier: number, difficulty: DungeonDifficulty, seed = 1) {
  const stage = select(tier, difficulty)
  return startAttempt(profile, stage.encounter, seed, stage)
}

function clear(profile: Profile, tier: number, difficulty: DungeonDifficulty, seed = 1) {
  const attempt = enter(profile, tier, difficulty, seed)
  return settleAttempt(attempt, attempt.pending!, 'victory', 1, { rounds: 6, corrosion: 0, fallen: 0 })
}

it('dá a cada tier uma masmorra com o próprio chefe, onda, material e ficha de nível fixo', () => {
  expect(dungeonRoutes).toHaveLength(10)
  expect(new Set(dungeonRoutes.map(({ materialId }) => materialId)).size).toBe(10)
  for (const { tier, materialId, boss, name, drop } of dungeonRoutes) {
    const stage = select(tier.id, 'normal')
    const scale = encounterScale(stage)
    const target = encounterBoss(scale)!
    expect(target).toMatchObject({ name: boss, level: dungeonLevel(tier.id, 'normal') })
    expect(target.recommendedPower).toBeGreaterThan(3000)
    expect(startBattle(enter(hero(Math.max(2, tier.minLevel)), tier.id, 'normal')).units.some(({ category }) => category === 'elite' || category === 'miniBoss')).toBe(true)
    expect(materialOrigins(materialId)).toEqual([`Masmorra T${tier.id} · ${name}`])
    expect(battleLootTables(stage).find(({ id }) => id === `dungeon:${tier.id}:normal`)).toMatchObject({ rows: [{ item: drop, chance: 0.20 }] })
  }
})

it('libera as dificuldades em sequência, preserva saves antigos e concede o prêmio inicial uma vez por modo', () => {
  const veteran = hero()
  expect(decodeProfile(JSON.parse(JSON.stringify(veteran)))?.campaign.dungeons).toBeUndefined()
  expect(dungeonBlock(hero(9), 2, 'normal')).toMatch(/nível 10/)
  expect(() => enter(veteran, 2, 'hard')).toThrow('Normal')
  const failed = enter(veteran, 2, 'normal')
  expect(decodeProfile(JSON.parse(JSON.stringify(failed)))?.pending).toMatchObject({ tier: 2, difficulty: 'normal' })
  expect(decodeProfile({ ...failed, pending: { ...failed.pending!, challenge: true } })).toBeNull()
  expect(settleAttempt(failed, failed.pending!, 'defeat', 1).campaign.dungeons).toBeUndefined()
  expect(settleAttempt(failed, failed.pending!, 'defeat', 1).relicary.stock).toEqual({})
  const first = clear(veteran, 2, 'normal')
  expect(first.campaign.zones).toEqual({})
  expect(first.campaign.dungeons).toMatchObject({ '2:normal': { clears: 1, stars: 3 } })
  expect(first.relicary.stock).toMatchObject({ 'dungeon-2-seal': 5, 'tier-2-residue': 2 })
  expect(first.loot?.history[0]?.context).toMatchObject({ difficulty: 'normal', tier: 2, first: true })
  expect(settleAttempt(first, failed.pending!, 'victory', 1)).toBe(first)
  const repeated = clear(first, 2, 'normal')
  expect(repeated.relicary.stock['dungeon-2-seal']).toBe(7)
  expect(repeated.loot?.history[0]?.context.first).toBe(false)
  const hard = clear(repeated, 2, 'hard')
  expect(hard.relicary.stock['dungeon-2-seal']).toBe(14)
  expect(hard.campaign.dungeons).toMatchObject({ '2:normal': { clears: 2 }, '2:hard': { clears: 1 } })
  expect(decodeProfile(JSON.parse(JSON.stringify(hard)))?.campaign).toEqual(hard.campaign)
  expect(dungeonsView(hard, 'hard', '')).toContain('Prêmio resgatado')
})

it('melhora XP, quantidade e qualidade conforme a dificuldade e limita XP de veteranos', () => {
  const profile = hero(66)
  const quote = dungeonDifficulties.map((difficulty) => dungeonRewardQuote(profile, select(7, difficulty))!)
  for (let index = 1; index < quote.length; index++) {
    const previous = quote[index - 1]!
    const next = quote[index]!
    expect(next.xp).toBeGreaterThan(previous.xp)
    expect(next.gold).toBeGreaterThan(previous.gold)
    expect(next.rules.seals).toBeGreaterThan(previous.rules.seals)
    expect(dungeonGearOdds(next, 66, 0).chance).toBeGreaterThan(dungeonGearOdds(previous, 66, 0).chance)
    expect(battleLootTables(select(7, next.difficulty)).at(-1)!.rows[0]!.chance)
      .toBeGreaterThan(battleLootTables(select(7, previous.difficulty)).at(-1)!.rows[0]!.chance)
  }
  expect(dungeonGearOdds(quote[0]!, 66, 0).rarities.some(({ rarity }) => rarity === 'Lendário')).toBe(false)
  expect(dungeonGearOdds(quote.at(-1)!, 66, 0).rarities.some(({ rarity }) => rarity === 'Divino')).toBe(true)
  expect(dungeonRewardQuote(hero(66), select(1, 'abyssal'))?.xp).toBe(0)
  const prepared = dungeonSelection(select(7, 'abyssal'))!
  expect(rollDungeonEquipment(prepared, 12, 66, balance.loot.equipment.pityAfter - 1)?.item).toMatch(/^tier-7-/)
  const invalid = { ...balance.dungeons.difficulties.hard, gearChance: 0.1 }
  expect(() => parseBalanceConfig({ ...balance, dungeons: { ...balance.dungeons, difficulties: { ...balance.dungeons.difficulties, hard: invalid } } }))
    .toThrow('dungeons.difficulties.hard')
})

it('prevê a peça lendária escolhida no saque e exibe quanto a Tesouraria recebe', () => {
  const selected = dungeonSelection(select(2, 'abyssal'))!
  const { weapon } = selected.route.tier
  const odds = dungeonGearOdds(selected, 16, 0)
  const protectedOdds = dungeonGearOdds(selected, 16, balance.loot.equipment.pityAfter - 1)
  const expected = dungeonItemChance(selected, odds, weapon, 'Lendário')
  expect(expected).toBeGreaterThan(0)
  expect(dungeonItemChance(selected, protectedOdds, weapon, 'Lendário')).toBeCloseTo(expected / odds.chance)
  expect(dungeonItemChance(selected, odds, 'tier-3-weapon', 'Lendário')).toBe(0)
  const rng = randomStream(22)
  let hits = 0
  const trials = 100_000
  for (let index = 0; index < trials; index++) {
    const item = rollDungeonEquipment(selected, rng(), 16, 0)
    if (item?.item === weapon && rarityRank(item.rarity) >= rarityRank('Lendário')) hits++
  }
  expect(Math.abs(hits - expected * trials)).toBeLessThan(5 * Math.sqrt(expected * trials))
  const view = dungeonsView({ ...hero(16), gold: 497 }, 'abyssal', '', 2, 1)
  expect(view).toContain('data-battle-credit-quote>3 de 41 Créditos')
  expect(view).toContain('A Tesouraria está com pouco ou nenhum espaço.')
  expect(view).toContain('325 selos · 64 vitórias restantes neste modo')
  expect(view).toContain('Saque principal · 0,6%')
})

it('introduz Vigia, pulso com aviso e barreira com contrajogo nas dificuldades superiores', () => {
  const encounter = (difficulty: DungeonDifficulty) => {
    const attempt = { id: 1, seed: 1, ...select(2, difficulty) }
    const battle = startBattle({ ...hero(), pending: attempt })
    return advanceBattle({ ...battle, phase: 'resolution', units: battle.units.map((unit) => unit.team === 'enemies' ? { ...unit, hp: 0 } : unit) }).state
  }
  for (const mode of ['normal', 'hard'] as const) {
    const battle = encounter(mode)
    const enemies = battle.units.map((unit) => unit.id === 'nucleus' ? { ...unit, hp: 1 } : unit)
    const wave = advanceBattle({ ...battle, phase: 'resolution', units: enemies }).state
    expect(wave.units.some(({ id }) => id === 'dungeon-guard')).toBe(mode === 'hard')
  }
  const nightmare = encounter('nightmare')
  const announced = advanceBattle({ ...nightmare, round: 3, phase: 'resolution' }).state
  expect(announced.dungeonPulseRound).toBe(4)
  const pulse = advanceBattle({ ...announced, phase: 'resolution' })
  expect(pulse.events).toContainEqual(expect.objectContaining({ ability: 'Pulso Ritual' }))
  const canceled = playerAction({ ...announced, macula: 100 }, 'ash-bastion', 'hero')
  expect(canceled.state.dungeonPulseRound).toBeUndefined()
  const abyssal = encounter('abyssal')
  expect(abyssal.sealed).toBe(true)
  const hit = playerAction(abyssal, 'strike', 'nucleus')
  expect(hit.state.units.find(({ id }) => id === 'nucleus')?.hp).toBe(abyssal.units.find(({ id }) => id === 'nucleus')?.hp)
  expect(playerAction({ ...abyssal, macula: 100 }, 'ash-bastion', 'hero').state.sealed).toBe(false)
})

it('troca somente selos disponíveis e conserva a compatibilidade com o projeto T4', () => {
  const profile = clear(hero(), 2, 'normal')
  const exchange = exchangeDungeonSeal(profile, 2)
  expect(exchange.profile.relicary.stock).toMatchObject({ 'tier-2-residue': 3, 'dungeon-2-seal': 1 })
  expect(() => exchangeDungeonSeal(exchange.profile, 2)).toThrow('selos suficientes')
  const project = clear(hero(30), 4, 'normal')
  expect(project.relicary.stock[balance.crafting.signature.blueprint]).toBe(1)
  expect(clear(project, 4, 'normal').relicary.stock[balance.crafting.signature.blueprint]).toBe(1)
})
