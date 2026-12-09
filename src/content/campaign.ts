import { balance } from './balance'
import type { Attributes } from './classes'
import type { CoreArt, MonsterId } from './monsters'
import type { RelicId, StockId } from './relics'

export const regions = { fields: 'Distrito Interditado', marsh: 'Galerias Subterrâneas', ridge: 'Coberturas de Alvor' } as const
export type Region = keyof typeof regions

export const frostAmbush = {
  skill: 'reposition', interval: 3, leapPower: 1.32, exposure: .24, exposureRounds: 2,
  openingWave: ['frostcat', 'glacier'],
  reward: 'pin-power',
} as const

export const cisternCover = {
  skill: 'cover-ally', interval: 3, damageFraction: .22, coveredDamage: .4,
  reward: 'pin-aim',
} as const

export const galleryFlood = {
  skill: 'open-floodgate', interval: 3, damageFraction: .09, exposure: .28, exposureRounds: 2,
  reward: 'pin-guard',
} as const

export const substationIsolation = {
  rounds: 2, dischargePerRelay: .07, reward: 'refinement-stone',
  stats: { hp: 22, power: 0, defense: 3, speed: 0 },
  relays: [
    { id: 'relay-west', name: 'Relé Oeste', slot: 0 },
    { id: 'relay-east', name: 'Relé Leste', slot: 2 },
  ],
} as const

export const tunnelSignal = { frequencies: 2, skill: 'tune-radio', coverShield: 16, reward: 'pin-resist' } as const

export const quarantineEvacuation = {
  civilianId: 'evacuee', name: 'Socorrista Nara', focusId: 'focus-0', rounds: 3, strikeMultiplier: 1.65,
  stats: { hp: 34, power: 0, defense: 5, speed: 0 },
  reward: 'pin-life',
} as const

interface Zone {
  name: string
  intro: string
  prerequisite: string
  region: Region
  monsters?: readonly MonsterId[]
  focus: number
  core: { name: string; stats: Attributes; art: MonsterId | CoreArt }
  ratingRounds: number
  marks: number
  rate: number
  loot: Partial<Record<StockId, number>>
  relic: RelicId
}

function zoneBalance(id: keyof typeof balance.loot.zones) {
  const { rate, marks, materials } = balance.loot.zones[id]
  return { ratingRounds: balance.dungeonRewards.expeditionRatings[id], marks, rate, loot: materials }
}

export const zones = {
  watch: {
    region: 'fields',
    name: 'Posto da Quarentena', intro: 'Dois focos mantêm o posto isolado. Desfaça os dois para revelar o núcleo.', prerequisite: 'gate',
    focus: 2, core: { name: 'Núcleo da Vigília', art: 'curse-watch', stats: { hp: 82, power: 17, defense: 7, speed: 8 } },
    ...zoneBalance('watch'), relic: 'veil-edge',
  },
  hollow: {
    region: 'fields',
    name: 'Túnel do Silêncio', intro: 'O rádio emudece no túnel de serviço. Desfaça os três focos que isolam a passagem.', prerequisite: 'watch',
    focus: 3, core: { name: 'Núcleo do Silêncio', art: 'curse-hollow', stats: { hp: 100, power: 18, defense: 7, speed: 11 } },
    ...zoneBalance('hollow'), relic: 'ash-mantle',
  },
  core: {
    region: 'fields',
    name: 'Subestação do Véu', intro: 'A subestação espalha Mácula pela rede elétrica. Expurgue os focos e destrua o núcleo.', prerequisite: 'hollow',
    focus: 3, core: { name: 'Calamidade do Véu', art: 'curse-veil', stats: { hp: 142, power: 22, defense: 9, speed: 12 } },
    ...zoneBalance('core'), relic: 'veil-rosary',
  },
  drowned: {
    region: 'marsh', name: 'Galeria Submersa', intro: 'Raízes amaldiçoadas travaram as comportas da drenagem. Abra caminho até a origem.', prerequisite: 'core',
    focus: 3, monsters: ['rootbound', 'moth', 'rootbound'],
    core: { name: 'Patriarca das Raízes', art: 'rootbound', stats: { hp: 126, power: 21, defense: 9, speed: 8 } },
    ...zoneBalance('drowned'), relic: 'veil-rosary',
  },
  mothvault: {
    region: 'marsh', name: 'Cisterna das Mariposas', intro: 'Encontre a matriarca. Suas escamas marcam primeiro o aliado mais frágil.', prerequisite: 'drowned',
    focus: 3, monsters: ['rootbound', 'moth', 'moth'],
    core: { name: 'Matriarca da Cisterna', art: 'moth', stats: { hp: 135, power: 22, defense: 8, speed: 15 } },
    ...zoneBalance('mothvault'), relic: 'hollow-loop',
  },
  frostpath: {
    region: 'ridge', name: 'Cobertura da Geada', intro: 'O gelo tomou a cobertura. Os linces atravessam a linha de frente para atingir a retaguarda.', prerequisite: 'mothvault',
    focus: 3, monsters: ['frostcat', 'frostcat', 'glacier'],
    core: { name: 'Lince do Degelo', art: 'frostcat', stats: { hp: 145, power: 23, defense: 8, speed: 16 } },
    ...zoneBalance('frostpath'), relic: 'ash-mantle',
  },
  observatory: {
    region: 'ridge', name: 'Torre das Cinzas', intro: 'Passe pela Sentinela de Cristal. O Vigia usa uma muralha na primeira fase e estilhaços na última camada.', prerequisite: 'frostpath',
    focus: 3, monsters: ['glacier', 'frostcat', 'glacier'],
    core: { name: 'Vigia do Gelo Antigo', art: 'glacier', stats: { hp: 158, power: 23, defense: 12, speed: 9 } },
    ...zoneBalance('observatory'), relic: 'abyss-heart',
  },
  nest: {
    region: 'fields',
    name: 'Ninho da Ruptura', intro: 'Uma fenda tomou a plataforma. Após os focos, use um Abismo Pessoal para romper a barreira do núcleo.', prerequisite: 'watch',
    focus: 3, core: { name: 'Sentinela da Ruptura', art: 'curse-rupture', stats: { hp: 151, power: 18, defense: 9, speed: 13 } },
    ...zoneBalance('nest'), relic: 'abyss-heart',
  },
} as const satisfies Record<string, Zone>

export type ZoneId = keyof typeof zones
export const zonesIds = Object.keys(zones) as ZoneId[]
export const zone = (id: ZoneId): Zone => zones[id]
export const challengeBonus = balance.loot.challengeBonus
export const sweepCost = balance.dungeonRewards.sweep.energyPerSweep
export const dailyEnergy = balance.dungeonRewards.sweep.energyPerDay
export const coreExchange = balance.economy.coreExchangeMarks
