import { classIds } from '../content/classes'
import { isDungeonDifficulty } from '../content/dungeon-modes'
import { dungeonRoute } from '../content/dungeons'
import { isRarity, rarityRank, type Rarity } from '../content/rarities'
import { materialSpec, relicSpec, type RelicId } from '../content/relics'
import { advanceBattle, areaTargets, availableTargets, playerAction, skillBlocked, startBattle, type Battle } from '../domain/battle'
import { combatPowerFor } from '../domain/combat-power'
import { craftingDetails, type CraftMethod } from '../domain/crafting'
import { dungeonRewardQuote } from '../domain/dungeons'
import { equipmentBlock, equipmentBonuses, rarityFor } from '../domain/equipment-scaling'
import { encounterBoss, encounterScale } from '../domain/enemy-scaling'
import { maxHeroLevel, xpAtLevel } from '../domain/experience'
import { battleLootTables, dungeonGearOdds, stockOdds } from '../domain/loot'
import { attributesFor, equip, heroGearWearer, newProfile, settleAttempt, type Attempt, type Profile } from '../domain/profile'
import { materialYield } from '../domain/recipe-scaling'
import { createRelic, isRelicId } from '../domain/relicary'
import { strengtheningCosts } from '../domain/strengthening'
import { balance } from '../content/balance'

export interface SimulationInput {
  classId: string; level: number; targetLevel: number; tier: number; difficulty: string;
  itemA: string; itemB: string; rarity: string; rank: number; misses: number; battlefield?: string;
  method: string; minutes: number; wins: number; spend: number;
}

export interface SimulationTable { title: string; columns: string[]; rows: (string | number)[][]; note?: string }
const percent = (value: number) => `${(100 * value).toFixed(2).replace('.', ',')}%`
const round = (value: number) => Math.round(value * 100) / 100
const integer = (value: number, min: number, max: number, label: string) => {
  if (!Number.isSafeInteger(value) || value < min || value > max) throw new Error(`${label}: informe um inteiro de ${min} a ${max}.`)
  return value
}

function equippedProfile(profile: Profile, id: RelicId, rank: number, rarity: Rarity) {
  const spec = relicSpec(id)
  const item = { ...createRelic(id, 'studio-item', 'test', rarityRank(rarity) >= rarityRank(spec.rarity) ? rarity : spec.rarity),
    refine: rank, ...(rank ? { strengtheningStart: 0 } : {}) }
  const draft = { ...profile, relicary: { ...profile.relicary, relics: [item] } }
  return { item, draft: equipmentBlock(item, heroGearWearer(profile.hero)) ? draft : equip(draft, item.key) }
}

function resolveSample(profile: Profile, attempt: Attempt) {
  let battle: Battle = startBattle({ ...profile, pending: attempt })
  let dealt = 0
  let received = 0
  const advance = ({ state, events }: ReturnType<typeof advanceBattle>) => {
    for (const event of events) if (event.kind === 'damage') {
      if (event.target === 'hero') received += event.amount ?? 0
      if (event.target && [...battle.units, ...state.units].some(({ id, team }) => id === event.target && team === 'enemies')) dealt += event.amount ?? 0
    }
    return state
  }
  for (let i = 0; i < 30 && battle.phase === 'player'; i++) {
    const hero = battle.units.find(({ id }) => id === 'hero')!
    const choices = battle.skills.filter((skill) => !skillBlocked(battle, skill)).flatMap((skill) => availableTargets(battle, skill).map((target) => {
      const attack = areaTargets(battle, skill, target).reduce((sum, unit) => sum + (unit.team === 'enemies'
        ? Math.min(unit.hp, Math.max(0, (skill.damage ?? 0) * hero.power - unit.defense * balance.combat.damage.defenseFactor)) : 0), 0)
      return { skill, target, score: skill.abyss && (battle.sealed || battle.dungeonPulseRound) ? 10_000
        : (battle.sealed ? 0 : attack) + (target.id === 'hero' && hero.hp < hero.maxHp / 2 ? (skill.heal ?? 0) : 0) }
    })).sort((a, b) => b.score - a.score)
    const pick = choices[0]
    if (!pick) break
    battle = advance(playerAction(battle, pick.skill.id, pick.target.id))
    for (let step = 0; step < 30 && battle.phase === 'resolution'; step++) battle = advance(advanceBattle(battle))
  }
  const hero = battle.units.find(({ id }) => id === 'hero')!
  return { victory: Number(battle.phase === 'victory'), survival: Number(hero.hp > 0), rounds: battle.round, dealt, received, health: hero.hp / hero.maxHp }
}

export function runSimulations(input: SimulationInput): SimulationTable[] {
  const level = integer(input.level, 1, maxHeroLevel, 'Nível inicial')
  const targetLevel = integer(input.targetLevel, level, maxHeroLevel, 'Nível final')
  const rank = integer(input.rank, 0, balance.enhancement.refine.maxRank, 'Fortalecimento')
  const misses = integer(input.misses, 0, 99, 'Falhas de saque')
  const minutes = integer(input.minutes, 1, 180, 'Minutos por vitória')
  const wins = integer(input.wins, 1, 100, 'Vitórias no dia')
  const spend = integer(input.spend, 0, 1000, 'Gasto por vitória')
  const classId = classIds.find((id) => input.classId === id)
  const route = dungeonRoute(input.tier)
  const { difficulty, itemA, itemB, rarity } = input
  const methods: CraftMethod[] = ['standard', 'regional', 'fragments', 'signature']
  const method = methods.find((id) => id === input.method)
  if (!classId || !route || !isDungeonDifficulty(difficulty) || !isRelicId(itemA) || !isRelicId(itemB) || !isRarity(rarity) || !method) {
    throw new Error('Selecione opções válidas de classe, masmorra e equipamento.')
  }
  const base = newProfile('Simulação', classId, 'feminine')
  const profile: Profile = { ...base, hero: { ...base.hero, xp: xpAtLevel(level) }, completed: ['ruins', 'gate'],
    recruits: [{ id: 'sentry', slot: 0, level: 1 }, { id: 'bowman', slot: 4, level: 1 }] }
  const id = route.tier.id
  const selection = { encounter: route.zone, tier: id, difficulty }
  const encounter = input.battlefield === 'gate' ? { encounter: 'gate' as const } : input.battlefield === 'nest' ? { encounter: 'nest' as const, teamSize: 2 }
    : input.battlefield === 'tower' && id > 1 ? { encounter: 'observatory' as const, challenge: true as const, tier: id } : selection
  const scale = encounterScale(encounter)
  const boss = encounterBoss(scale)!
  const dungeon = dungeonRewardQuote(profile, selection)!
  const rarityOdds = dungeonGearOdds(dungeon, level, misses)
  const itemRanks = [itemA, itemB].map((key) => equippedProfile(profile, key, rank, rarity))
  const xpLevels = Array.from(new Set(Array.from({ length: Math.min(12, targetLevel - level + 1) }, (_, index) =>
    Math.min(targetLevel, level + Math.round(index * (targetLevel - level) / Math.max(1, Math.min(11, targetLevel - level)))))))
  const forge = craftingDetails(profile, itemA, method)
  const needs = forge.materials.map(({ id: material, name, amount }) => {
    const yieldFor = materialYield(material, forge.tier.id)
    const required = yieldFor > 0 ? Math.ceil(amount / yieldFor) : null
    return [name, amount, round(yieldFor), required ?? 'Fonte especial', required === null ? '—' : required * minutes]
  })
  const ingredientTimes = needs.flatMap((row) => typeof row[4] === 'number' ? [row[4]] : [])
  const timeRange = ingredientTimes.length
    ? ` Referência de ${Math.max(...ingredientTimes)}–${ingredientTimes.reduce((sum, value) => sum + value, 0)} min para as fontes estimadas.` : ''
  const sample = Array.from({ length: 32 }, (_, j) => resolveSample(itemRanks[0]!.draft,
    { ...encounter, id: j + 1, seed: Math.imul(j + 1, 0x9e3779b9) >>> 0 }))
  const average = (key: keyof typeof sample[number]) => sample.reduce((sum, row) => sum + row[key], 0) / sample.length
  let state = profile
  let earned = 0
  let used = 0
  for (let i = 0; i < wins; i++) {
    const attempt = { ...selection, id: i + 1, seed: i + 1 }
    const next = settleAttempt({ ...state, pending: attempt, nextAttempt: i + 2 }, attempt, 'victory', 86_400_000)
    earned += next.gold - state.gold
    const debit = Math.min(next.gold, spend)
    used += debit
    state = { ...next, gold: next.gold - debit }
  }
  return [
    { title: 'Evolução do personagem', columns: ['Nível', 'XP acumulado', 'XP para subir', 'Vida', 'Ataque', 'Defesa', 'Poder'], rows: xpLevels.map((value) => {
      const at = { ...profile, hero: { ...profile.hero, xp: xpAtLevel(value) } }
      const stats = attributesFor(at)
      return [value, at.hero.xp, xpAtLevel(value + 1) - at.hero.xp, stats.hp, stats.power, stats.defense, combatPowerFor(at)]
    }) },
    { title: 'Comparação de equipamentos', columns: ['Peça', 'Raridade', 'Vida', 'Ataque', 'Defesa', 'Crítico', 'Poder equipado'], rows: itemRanks.map(({ item, draft }) => {
      const stats = equipmentBonuses(item)
      return [relicSpec(item.id).name, rarityFor(item), stats.hp, stats.power, stats.defense, percent(stats.criticalChance),
        Object.values(draft.relicary.slots).length ? combatPowerFor(draft) : 'Requisito pendente']
    }) },
    { title: 'Fortalecimento e custo médio', columns: ['Grau', 'Chance inicial', 'Tentativas médias', 'Créditos médios', 'Cinzas médias', 'Icor médio'],
      rows: balance.enhancement.refine.successByRank.map((_, index) => {
        const step = strengtheningCosts(index + 1)
        return [`+${index + 1}`, percent(step.baseChance), round(step.attempts), round(step.average.credits), round(step.average.ash), round(step.average.catalyst)]
      }), note: 'A média usa a proteção contra azar da revisão e começa com zero falhas em cada grau.' },
    { title: 'Saque de equipamento', columns: ['Raridade elegível', 'Se uma peça cair', 'Por vitória'],
      rows: rarityOdds.rarities.map(({ rarity: label, probability }) => [label, percent(probability), percent(probability * rarityOdds.chance)]),
      note: `${percent(rarityOdds.chance)} de chance de cair equipamento${rarityOdds.protectedDrop ? ' com proteção ativa' : ''}.` },
    { title: 'Tabelas de materiais da masmorra', columns: ['Origem', 'Material', 'Chance', 'Quantidade'],
      rows: stockOdds(battleLootTables(selection), level).map(({ source, item, chance, min, max }) => [source, materialSpec(item).name, percent(chance), min === max ? min : `${min}–${max}`]),
      note: `Garantidos: ${Object.entries(dungeon.stock).map(([stock, amount]) => `${amount} ${materialSpec(stock as Parameters<typeof materialSpec>[0]).name}`).join(' · ')} na primeira vitória.` },
    { title: 'Fabricação e esforço médio', columns: ['Material', 'Quantidade', 'Rendimento por luta equivalente', 'Lutas equivalentes', 'Minutos'], rows: needs,
      note: forge.recipe ? `${forge.recipe.credits} Créditos.${timeRange} O cálculo usa as melhores fontes conhecidas. Pré-requisitos e fontes especiais têm duração própria.${forge.blueprint ? ` Projeto exigido: ${forge.blueprint.name}.` : ''}` : 'A receita escolhida está indisponível para a peça A.' },
    { title: 'Combate e poder recomendado', columns: ['Chefe', 'Nível', 'Vida', 'Ataque', 'Defesa', 'Poder recomendado', 'Vitórias', 'Sobrevivência', 'Vida restante', 'Dano causado/rodada', 'Dano recebido/rodada'],
      rows: [[boss.name, boss.level, boss.stats.hp, boss.stats.power, boss.stats.defense, boss.recommendedPower ?? 0, percent(average('victory')), percent(average('survival')),
        percent(average('health')), round(average('dealt') / average('rounds')), round(average('received') / average('rounds'))]],
      note: '32 batalhas com sementes fixas, peça A, dois aliados e decisões automáticas. Resultados em até 30 rodadas.' },
    { title: 'Economia e geração de recursos', columns: ['Vitórias', 'Minutos ativos', 'Créditos recebidos', 'Créditos gastos', 'Saldo final', 'XP ganho', 'Selos'],
      rows: [[wins, wins * minutes, earned, used, state.gold, state.hero.xp - profile.hero.xp, state.relicary.stock[route.materialId] ?? 0]],
      note: 'Um dia simulado desde saldo zero. Inclui primeira vitória, teto de repetições, espaço na Tesouraria e o gasto definido.' },
  ]
}
