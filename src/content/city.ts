import { balance } from './balance'

export const baseName = 'Central de Contenção'
export const plazaName = 'Pátio de Alvor'
export const lobbyName = 'Santuário de Selamento'

export const buildings = {
  council: {
    name: 'Sala de Comando', icon: '⌖',
    description: 'Coordena a quarentena e amplia o nível máximo das instalações.',
    position: [27, 37], upgrades: balance.economy.city.upgrades.council,
  },
  barracks: {
    name: 'Quartel das Maldições', icon: '⛨',
    description: 'Reúne agentes de campo e define o nível máximo do treinamento.',
    position: [75, 36], upgrades: balance.economy.city.upgrades.barracks,
  },
  farm: {
    name: 'Laboratório', icon: '⌬',
    description: 'Prepara provisões para equipar as equipes antes do expurgo.',
    position: [23, 68], upgrades: balance.economy.city.upgrades.farm,
  },
  treasury: {
    name: 'Cofre de Contenção', icon: '◇',
    description: 'Protege a reserva de créditos e aumenta o limite de armazenamento.',
    position: [76, 69], upgrades: balance.economy.city.upgrades.treasury,
  },
} as const

export type BuildingId = keyof typeof buildings
export const buildingIds = Object.keys(buildings) as BuildingId[]
export const maxBuildingLevel = balance.economy.city.maxBuildingLevel
export const farmRates = balance.economy.city.laboratory
export const goldLimits = balance.economy.city.goldLimits
