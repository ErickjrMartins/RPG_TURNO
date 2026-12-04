import { balance } from './balance'
import { zones } from './campaign'
import type { ClassId } from './classes'

export type TargetRule = 'front' | 'enemy' | 'row' | 'ally' | 'lowest-ally' | 'self' | 'allies' | 'enemies'
export type EffectKind = 'shield' | 'marked' | 'weakened' | 'burning' | 'mending'
export const effectNames: Readonly<Record<EffectKind, string>> = {
  shield: 'Escudo', marked: 'Marca', weakened: 'Fraqueza', burning: 'Queimadura', mending: 'Regeneração',
}

export type Visual = 'slash' | 'arrow' | 'bolt' | 'blast' | 'heal' | 'healing-field' | 'ward' | 'hex' | 'abyss'

export interface Skill {
  id: string
  name: string
  description: string
  icon: string
  cost: number
  cooldown: number
  target: TargetRule
  visual?: Visual
  abyss?: true
  resource?: 'macula'
  damage?: number
  heal?: number
  healPercent?: number
  energy?: number
  effect?: { kind: EffectKind; strength: number; rounds: number }
}

export const skillsByClass: Record<ClassId, readonly Skill[]> = {
  warrior: [
    { id: 'strike', visual: 'slash', name: 'Golpe Firme', icon: '⚔︎', description: 'Fere um inimigo na linha de frente e gera 12 de Ímpeto.', cost: 0, cooldown: 0, target: 'front', damage: 1, energy: 12 },
    { id: 'wall', visual: 'ward', name: 'Muralha', icon: '⬡', description: 'Concede a um aliado um escudo que absorve até 32 de dano por duas rodadas.', cost: 20, cooldown: 2, target: 'ally', effect: { kind: 'shield', strength: 32, rounds: 2 } },
    { id: 'charge', visual: 'slash', name: 'Investida', icon: '✦', description: 'Causa dano pesado e enfraquece o ataque do alvo por duas rodadas.', cost: 35, cooldown: 2, target: 'enemy', damage: 1.65, effect: { kind: 'weakened', strength: 0.25, rounds: 2 } },
  ],
  archer: [
    { id: 'shot', visual: 'arrow', name: 'Disparo', icon: '➶', description: 'Atinge qualquer inimigo e gera 12 de Concentração.', cost: 0, cooldown: 0, target: 'enemy', damage: 0.9, energy: 12 },
    { id: 'barrage', visual: 'arrow', name: 'Rajada Dupla', icon: '❯', description: 'Dispara duas flechas energizadas para o alto. Elas caem sobre o alvo escolhido.', cost: 20, cooldown: 1, target: 'enemy', damage: 1.65 },
    { id: 'mark', visual: 'hex', name: 'Marca da Caça', icon: '◎', description: 'Causa dano extra e aumenta o dano recebido pelo alvo por duas rodadas.', cost: 35, cooldown: 3, target: 'enemy', damage: 1.3, effect: { kind: 'marked', strength: 0.3, rounds: 2 } },
  ],
  mage: [
    { id: 'spark', visual: 'bolt', name: 'Centelha', icon: '✧', description: 'Atinge qualquer inimigo e gera 12 de Foco.', cost: 0, cooldown: 0, target: 'enemy', damage: 0.92, energy: 12 },
    { id: 'rain', visual: 'blast', name: 'Chuva Astral', icon: '✶', description: 'Atinge a fileira do alvo e deixa os inimigos em chamas.', cost: 20, cooldown: 2, target: 'row', damage: 1.12, effect: { kind: 'burning', strength: 5, rounds: 2 } },
    { id: 'renew', visual: 'heal', name: 'Renovação', icon: '✚', description: 'Restaura até 45 de vida de um aliado.', cost: 35, cooldown: 2, target: 'ally', heal: 45 },
    { id: 'chorus', visual: 'healing-field', name: 'Coro Vital', icon: '✺', description: 'Cura até 22 de vida em todos os aliados.', cost: 45, cooldown: 3, target: 'allies', heal: 22 },
  ],
}

export const abyssSpecs = {
  warrior: {
    name: 'Bastião de Cinzas', visual: 'abyss', id: 'ash-bastion', target: 'allies',
    icon: '⬡', cost: 60, cooldown: 3, abyss: true,
    description: 'Ergue escudos para toda a formação e reduz em 30% o dano dos inimigos.',
    tint: '#e4ab6e',
  },
  archer: {
    name: 'Firmamento da Caça', visual: 'abyss', id: 'hunter-firmament', target: 'enemy',
    icon: '◎', cost: 60, cooldown: 3, abyss: true,
    description: 'Marca a presa. Toda a formação causa 40% a mais de dano contra ela. A marca salta se o alvo cair.',
    tint: '#c8e688',
  },
  mage: {
    name: 'Círculo do Vazio', visual: 'abyss', id: 'void-circle', target: 'row',
    icon: '✶', cost: 60, cooldown: 3, abyss: true,
    description: 'Desacelera a fileira escolhida por 3 rodadas, pulsa no fim de cada rodada e amplifica em 20% as magias ofensivas contra essa fileira.',
    tint: '#c4a5f9',
  },
} as const satisfies Record<ClassId, Skill & { tint: string }>

export const encounters = {
  watch: { ...zones.watch, get reward() { return { ...balance.dungeonRewards.encounters.watch, itemId: null } as const } },
  hollow: { ...zones.hollow, get reward() { return { ...balance.dungeonRewards.encounters.hollow, itemId: null } as const } },
  core: { ...zones.core, get reward() { return { ...balance.dungeonRewards.encounters.core, itemId: null } as const } },
  drowned: { ...zones.drowned, get reward() { return { ...balance.dungeonRewards.encounters.drowned, itemId: null } as const } },
  mothvault: { ...zones.mothvault, get reward() { return { ...balance.dungeonRewards.encounters.mothvault, itemId: null } as const } },
  frostpath: { ...zones.frostpath, get reward() { return { ...balance.dungeonRewards.encounters.frostpath, itemId: null } as const } },
  observatory: { ...zones.observatory, get reward() { return { ...balance.dungeonRewards.encounters.observatory, itemId: null } as const } },
  nest: { ...zones.nest, get reward() { return { ...balance.dungeonRewards.encounters.nest, itemId: null } as const } },
  ruins: {
    name: 'Estação Aurora',
    intro: 'A estação está interditada. Escolha uma habilidade e indique o alvo para conter a primeira maldição.',
    get reward() { return { ...balance.dungeonRewards.encounters.ruins, itemId: 'dawn-brooch' } as const },
  },
  gate: {
    name: 'Bloqueio da Linha 7',
    boss: 'Custódio da Linha 7',
    intro: 'Um trem parou atrás da barreira. O Custódio invoca reforço e muda de ataque abaixo de metade da vida.',
    get reward() { return { ...balance.dungeonRewards.encounters.gate, itemId: 'gate-insignia' } as const },
  },
  drill: {
    name: 'Simulador de Combate',
    intro: 'A Central montou um exercício com doze posições. Teste Juras e Abismos com uma formação completa.',
    get reward() { return { ...balance.dungeonRewards.encounters.drill, itemId: null } as const },
  },
} as const

export const items = {
  'dawn-brooch': { name: 'Broche do Alvorecer', power: 3, defense: 2 },
  'gate-insignia': { name: 'Credencial da Linha 7', power: 5, defense: 3 },
} as const

export type ItemId = keyof typeof items
export type EncounterId = keyof typeof encounters

export const troops = {
  sentry: { name: 'Sentinela', role: 'Absorve golpes na frente', ...balance.economy.troopHiring.sentry, hp: 76, power: 16, defense: 9, speed: 5 },
  bowman: { name: 'Besteiro', role: 'Ataca da retaguarda', ...balance.economy.troopHiring.bowman, hp: 52, power: 21, defense: 4, speed: 11 },
} as const

export type TroopId = keyof typeof troops
