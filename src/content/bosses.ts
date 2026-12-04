import type { ZoneId } from './campaign'
import type { Skill } from './adventure'
import type { MiniBossId } from './enemy-categories'

export type BossId = 'gate' | ZoneId | MiniBossId

interface BossPhase {
  name: string
  energy: readonly [string, string]
}

interface BossSpec {
  level: number
  layers: 1 | 2 | 3 | 4
  rune: string
  metal: string
  ornament: 'spines' | 'hooks' | 'shards'
  particles: 'embers' | 'mist' | 'sparks'
  change: 'reinforced' | 'barrier-broken' | 'last-layer'
  phases: readonly [BossPhase, BossPhase]
}

export const bosses: Readonly<Record<BossId, BossSpec>> = {
  gate: {
    level: 2, layers: 4, rune: 'ᛟ', metal: '#a6856c', ornament: 'spines', particles: 'sparks', change: 'reinforced',
    phases: [
      { name: 'Vigília do Bloqueio', energy: ['#8345e6', '#74d8ff'] },
      { name: 'Corte do Véu', energy: ['#c53065', '#ffb46d'] },
    ],
  },
  watch: {
    level: 3, layers: 2, rune: 'ᚲ', metal: '#c48356', ornament: 'hooks', particles: 'embers', change: 'last-layer',
    phases: [
      { name: 'Brasa contida', energy: ['#bb4923', '#ffe487'] },
      { name: 'Brasa exposta', energy: ['#df3d25', '#ff9260'] },
    ],
  },
  hollow: {
    level: 4, layers: 3, rune: 'ᛁ', metal: '#83a598', ornament: 'hooks', particles: 'mist', change: 'last-layer',
    phases: [
      { name: 'Névoa do Brejo', energy: ['#227f83', '#c0ffd6'] },
      { name: 'Névoa profunda', energy: ['#3b5fa1', '#74fcfb'] },
    ],
  },
  core: {
    level: 5, layers: 4, rune: 'ᛉ', metal: '#a490b9', ornament: 'spines', particles: 'mist', change: 'last-layer',
    phases: [
      { name: 'Véu intacto', energy: ['#823cbd', '#e8a1ff'] },
      { name: 'Véu em ruína', energy: ['#603dcd', '#98dcff'] },
    ],
  },
  drowned: {
    level: 6, layers: 3, rune: 'ᛒ', metal: '#a79e61', ornament: 'hooks', particles: 'mist', change: 'last-layer',
    phases: [
      { name: 'Raízes submersas', energy: ['#477746', '#d3ff99'] },
      { name: 'Raízes expostas', energy: ['#8a651d', '#fcdf86'] },
    ],
  },
  mothvault: {
    level: 7, layers: 3, rune: 'ᛈ', metal: '#bc87b8', ornament: 'spines', particles: 'sparks', change: 'last-layer',
    phases: [
      { name: 'Escamas abissais', energy: ['#a64192', '#ffc8fa'] },
      { name: 'Escamas incandescentes', energy: ['#bb3b67', '#ffb2ab'] },
    ],
  },
  frostpath: {
    level: 8, layers: 3, rune: 'ᛋ', metal: '#8aa8bd', ornament: 'shards', particles: 'sparks', change: 'last-layer',
    phases: [
      { name: 'Geada', energy: ['#4078c2', '#e2faff'] },
      { name: 'Degelo', energy: ['#277281', '#8bffe9'] },
    ],
  },
  observatory: {
    level: 9, layers: 4, rune: 'ᚺ', metal: '#a2b6c7', ornament: 'shards', particles: 'mist', change: 'last-layer',
    phases: [
      { name: 'Gelo antigo', energy: ['#416dc4', '#b0eaff'] },
      { name: 'Gelo fraturado', energy: ['#437da6', '#fcfdff'] },
    ],
  },
  nest: {
    level: 5, layers: 4, rune: 'ᛞ', metal: '#b78394', ornament: 'shards', particles: 'embers', change: 'barrier-broken',
    phases: [
      { name: 'Barreira erguida', energy: ['#6b477a', '#cbadff'] },
      { name: 'Barreira rompida', energy: ['#b42e62', '#ffb493'] },
    ],
  },
  'frost-sentinel': {
    level: 8, layers: 2, rune: 'ᛋ', metal: '#8395ad', ornament: 'shards', particles: 'mist', change: 'last-layer',
    phases: [
      { name: 'Gelo compactado', energy: ['#326bab', '#b8e8ff'] },
      { name: 'Gelo em ruptura', energy: ['#5250af', '#ffefff'] },
    ],
  },
  'spire-sentinel': {
    level: 9, layers: 2, rune: 'ᚺ', metal: '#879caf', ornament: 'shards', particles: 'sparks', change: 'last-layer',
    phases: [
      { name: 'Vigia de Cristal', energy: ['#336791', '#c2f2ff'] },
      { name: 'Cristal exposto', energy: ['#6d50c3', '#bfeeff'] },
    ],
  },
}

export const miniBosses = {
  frostpath: { id: 'frost-sentinel', name: 'Guardião da Geada' },
  observatory: { id: 'spire-sentinel', name: 'Sentinela de Cristal' },
} as const satisfies Partial<Record<ZoneId, { id: MiniBossId; name: string }>>

export function bossCategory(id: BossId) {
  if (id === 'frost-sentinel' || id === 'spire-sentinel') return 'miniBoss' as const
  return id === 'observatory' || id === 'nest' ? 'specialBoss' as const : 'boss' as const
}

type BossSkill = Omit<Skill, 'cost' | 'cooldown' | 'icon' | 'description' | 'target'> & { target: 'self' | 'enemy' | 'row' }
interface BossMove {
  skill: Skill
  every: number
}

function move(id: string, name: string, every: number, data: Omit<BossSkill, 'id' | 'name'>): BossMove {
  return { every, skill: { id, name, cost: 0, cooldown: 0, icon: '', description: '', ...data } }
}

const glacialWall = move('glacial-wall', 'Muralha Glacial', 3, { target: 'self', visual: 'ward', effect: { kind: 'shield', strength: 25, rounds: 2 } })
const frostLeap = move('frost-leap', 'Salto de Geada', 1, { target: 'enemy', visual: 'slash', damage: 1.12 })

export const bossMoves: Record<BossId, readonly [BossMove | null, BossMove]> = {
  gate: [null, move('gate-cut', 'Corte do Véu', 2, { target: 'row', visual: 'slash', damage: 1.1 })],
  watch: [move('embers', 'Brasa Errante', 3, { target: 'enemy', visual: 'bolt', damage: 0.90 }),
    move('ember-burst', 'Brasa Exposta', 2, { target: 'enemy', visual: 'blast', damage: 1.12, effect: { kind: 'burning', strength: 3, rounds: 2 } })],
  hollow: [move('hollow-mist', 'Sopro do Silêncio', 3, { target: 'enemy', visual: 'hex', damage: 0.92 }),
    move('deep-mist', 'Névoa Profunda', 2, { target: 'row', visual: 'hex', damage: 0.85, effect: { kind: 'weakened', strength: 0.17, rounds: 2 } })],
  core: [move('veil-pulse', 'Pulso do Véu', 3, { target: 'enemy', visual: 'blast', damage: 1.04 }),
    move('veil-fracture', 'Fratura do Véu', 2, { target: 'row', visual: 'blast', damage: 1.03 })],
  drowned: [move('drowning-roots', 'Raízes Afogadas', 2, { target: 'enemy', visual: 'hex', damage: 0.85, effect: { kind: 'weakened', strength: 0.26, rounds: 2 } }),
    move('open-roots', 'Raízes Expostas', 2, { target: 'row', visual: 'hex', damage: 0.95, effect: { kind: 'weakened', strength: 0.20, rounds: 2 } })],
  mothvault: [move('cistern-scales', 'Escamas do Abismo', 2, { target: 'enemy', visual: 'hex', damage: 0.85, effect: { kind: 'marked', strength: 0.22, rounds: 2 } }),
    move('hot-scales', 'Escamas Incandescentes', 2, { target: 'row', visual: 'blast', damage: 0.95, effect: { kind: 'marked', strength: 0.20, rounds: 2 } })],
  frostpath: [frostLeap, move('thaw-rage', 'Fúria do Degelo', 1, { target: 'enemy', visual: 'slash', damage: 1.25 })],
  observatory: [glacialWall, move('ancient-shards', 'Estilhaços Antigos', 2, { target: 'row', visual: 'blast', damage: 1.10 })],
  nest: [move('sealed-pulse', 'Pulso da Barreira', 2, { target: 'enemy', visual: 'bolt', damage: 1.05 }),
    move('rupture-wave', 'Onda da Ruptura', 2, { target: 'row', visual: 'blast', damage: 1.08, effect: { kind: 'marked', strength: 0.15, rounds: 2 } })],
  'frost-sentinel': [glacialWall, move('frost-crack', 'Fenda de Geada', 2, { target: 'enemy', visual: 'slash', damage: 1.15 })],
  'spire-sentinel': [glacialWall, move('crystal-fall', 'Queda de Cristal', 2, { target: 'row', visual: 'blast', damage: 0.9 })],
}
