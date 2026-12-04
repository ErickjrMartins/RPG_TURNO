import { strengthenRelic } from '../src/domain/strengthening'
import { expect, it } from 'vitest'
import { classIds, type ClassId } from '../src/content/classes'
import { stock, type StockId } from '../src/content/relics'
import { advanceBattle, availableTargets, playerAction, skillBlocked, startBattle, type Battle } from '../src/domain/battle'
import { bindCurse } from '../src/domain/bindings'
import { equip, hire, isProfile, newProfile, settleAttempt, startAttempt, type Profile } from '../src/domain/profile'

const seeds = [9, 500, 212366153]
let seedState = 0x41555241
while (seeds.length < 64) {
  seedState = (Math.imul(seedState, 1664525) + 1013904223) >>> 0
  seeds.push(seedState)
}
const now = new Date(2026, 11, 2, 12).getTime()
const roundLimit = 30
const materials = Object.keys(stock) as StockId[]
type Encounter = 'ruins' | 'gate' | 'watch'
type Preparation = 'entrada' | 'preparado'
const mainAttack: Record<ClassId, string> = { warrior: 'charge', archer: 'barrage', mage: 'rain' }

function chooseAction(battle: Battle) {
  const hero = battle.units[0]!
  const heavy = battle.skills.find((skill) => skill.id === mainAttack[battle.classId])!
  const heal = battle.skills.find((skill) => skill.id === 'renew')
  if (heal && hero.maxHp - hero.hp >= 40 && !skillBlocked(battle, heal)) return { skill: heal.id, target: hero.id }
  const skill = skillBlocked(battle, heavy) ? battle.skills[0]! : heavy
  const targets = availableTargets(battle, skill)
  const target = targets.find((entry) => entry.id !== 'reinforcement') ?? targets[0]!
  return { skill: skill.id, target: target.id }
}

function play(profile: Profile, encounter: Encounter, preparation: Preparation, seed: number) {
  const pending = startAttempt(profile, encounter, seed)
  let battle = startBattle(pending)
  const actions: ReturnType<typeof chooseAction>[] = []
  while (battle.phase === 'player' && actions.length < roundLimit) {
    const action = chooseAction(battle)
    actions.push(action)
    battle = playerAction(battle, action.skill, action.target).state
    for (let update = 0; battle.phase === 'resolution'; update++) {
      if (update >= 13) throw new Error('A fila da rodada excedeu a formação máxima.')
      battle = advanceBattle(battle).state
    }
  }
  const hero = battle.units[0]!
  const fallen = battle.units.filter((unit) => unit.team === 'allies' && unit.hp === 0).length
  const outcome = battle.phase === 'victory' || battle.phase === 'defeat' ? battle.phase : 'limite'
  const settled = outcome === 'limite' ? profile : settleAttempt(pending, battle.attempt, outcome, now,
    { rounds: actions.length, fallen, corrosion: battle.corrosion })
  if (outcome !== 'limite') expect(settleAttempt(settled, battle.attempt, outcome, now)).toBe(settled)
  expect(isProfile(settled)).toBe(true)
  const reward = {
    xp: settled.hero.xp - profile.hero.xp,
    credits: settled.gold - profile.gold,
    supplies: settled.supplies - profile.supplies,
    materials: Object.fromEntries(materials
      .map((id) => [id, (settled.relicary.stock[id] ?? 0) - (profile.relicary.stock[id] ?? 0)] as const)
      .filter(([, count]) => count !== 0)),
    relics: settled.relicary.relics.filter((item) => !profile.relicary.relics.some((initial) => initial.key === item.key)).map((item) => item.id),
  }
  return {
    settled,
    sample: {
      encounter, preparation, classId: profile.hero.classId, seed, outcome, actions, fallen,
      rounds: actions.length, hp: hero.hp, maxHp: hero.maxHp, reward,
    },
  }
}

function measure() {
  const samples: ReturnType<typeof play>['sample'][] = []
  for (const seed of seeds) {
    for (const classId of classIds) {
      const station = play(newProfile('Alda', classId, 'feminine'), 'ruins', 'entrada', seed)
      samples.push(station.sample)
      if (station.sample.outcome !== 'victory') continue

      const gate = play(station.settled, 'gate', 'entrada', seed)
      const equipped = equip(station.settled, 'dawn-brooch')
      const formation = bindCurse(hire(hire(equipped, 'sentry'), 'bowman'), 'bound-cinder')
      expect([formation.gold, formation.supplies]).toEqual([9, 1])
      const preparedGate = play(formation, 'gate', 'preparado', seed)
      samples.push(gate.sample, preparedGate.sample)
      if (preparedGate.sample.outcome !== 'victory') continue

      const watch = play(preparedGate.settled, 'watch', 'entrada', seed)
      const withBadge = equip(preparedGate.settled, 'gate-insignia')
      const improved = strengthenRelic(withBadge, 'gate-insignia', () => 0).profile
      expect([improved.relicary.stock.ash, improved.relicary.stock.ichor]).toEqual([28, 8])
      const preparedWatch = play(improved, 'watch', 'preparado', seed)
      samples.push(watch.sample, preparedWatch.sample)
    }
  }
  return samples
}

function report(samples: ReturnType<typeof measure>) {
  const groups = new Map<string, typeof samples>()
  for (const sample of samples) {
    const key = [sample.encounter, sample.preparation, sample.classId].join('/')
    const group = groups.get(key) ?? []
    group.push(sample)
    groups.set(key, group)
  }
  const mean = (values: number[]) => values.length ? Number((values.reduce((sum, value) => sum + value, 0) / values.length).toFixed(2)) : null
  const median = (values: number[]) => {
    const ordered = [...values].sort((first, second) => first - second)
    const middle = Math.floor(ordered.length / 2)
    return ordered.length ? (ordered[middle]! + ordered[Math.floor((ordered.length - 1) / 2)]!) / 2 : null
  }
  return [...groups.entries()].map(([scenario, group]) => {
    const wins = group.filter(({ outcome }) => outcome === 'victory')
    const rounds = group.map((sample) => sample.rounds)
    return {
      scenario, attempts: group.length, wins: wins.length, losses: group.filter(({ outcome }) => outcome === 'defeat').length,
      limits: group.filter(({ outcome }) => outcome === 'limite').length,
      rounds: { min: Math.min(...rounds), median: median(rounds), max: Math.max(...rounds) },
      hpPercent: mean(group.map(({ hp, maxHp }) => 100 * hp / maxHp)),
      fallen: mean(group.map((sample) => sample.fallen)),
      rewardPerWin: {
        xp: mean(wins.map(({ reward }) => reward.xp)),
        credits: mean(wins.map(({ reward }) => reward.credits)),
        supplies: mean(wins.map(({ reward }) => reward.supplies)),
        materials: Object.fromEntries(materials.map((id) => [id, mean(wins.map(({ reward }) => reward.materials[id] ?? 0))])
          .filter(([, value]) => value !== null && value !== 0)),
      },
    }
  })
}

it('reproduz a linha de base por semente e preserva o registro de ações', () => {
  const first = measure()
  const station = first.filter(({ encounter }) => encounter === 'ruins')
  const gate = first.filter(({ encounter }) => encounter === 'gate')
  const watch = first.filter(({ encounter }) => encounter === 'watch')
  expect(new Set(seeds).size).toBe(64)
  expect(station).toHaveLength(seeds.length * classIds.length)
  expect(gate).toHaveLength(2 * station.filter(({ outcome }) => outcome === 'victory').length)
  expect(watch).toHaveLength(2 * gate.filter(({ outcome, preparation }) => outcome === 'victory' && preparation === 'preparado').length)
  expect(first.every(({ outcome }) => outcome !== 'limite')).toBe(true)
  expect(measure()).toEqual(first)
  if (import.meta.env.VITE_AURORA_BASELINE_REPORT === '1') {
    const selected = import.meta.env.VITE_AURORA_BASELINE_SEED
    const replay = selected === 'all' ? first : selected === undefined ? undefined : first.filter(({ seed }) => seed === Number(selected))
    console.log(JSON.stringify({ scenarios: report(first), replay }))
  }
})

it('confere as recompensas da campanha com os fixtures atuais', () => {
  const fixtures = {
    ruins: { xp: 60, credits: 60, supplies: 5, materials: { ash: 12, ichor: 3, graft: 1, 'pin-power': 1 }, relics: ['dawn-brooch'] },
    gate: { xp: 80, credits: 85, supplies: 3, materials: { ash: 18, ichor: 6, 'curse-core': 1, 'pin-guard': 1 }, relics: ['gate-insignia'] },
    watch: { xp: 122, credits: 22, supplies: 2, materials: { ash: 9, marks: 2, 'curse-core': 1, 'glyph-pest': 1, 'pin-life': 1, graft: 1, 'profaned-thread': 2 }, relics: ['veil-edge', 'ember-loop'] },
  }
  for (const { outcome, encounter, reward } of measure()) {
    if (outcome === 'victory') {
      expect(reward).toMatchObject(fixtures[encounter])
      if (encounter === 'watch') expect([5, 6]).toContain(reward.materials.ichor)
    }
    else expect(reward).toEqual({ xp: 0, credits: 0, supplies: 0, materials: {}, relics: [] })
  }
})
