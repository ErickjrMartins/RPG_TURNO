export const baseStock = {
  ash: { name: 'Cinzas de Maldição', icon: 'item-ash.webp', category: 'Materiais' },
  ichor: { name: 'Coágulos de Icor', icon: 'item-ichor.webp', category: 'Materiais' },
  graft: { name: 'Selo de Enxerto', icon: 'item-graft.webp', category: 'Selos & Núcleos' },
  'pin-power': { name: 'Prego de Ataque', icon: 'item-pin-power.webp', category: 'Selos & Núcleos' },
  'pin-life': { name: 'Prego de Vida', icon: 'item-pin-life.webp', category: 'Selos & Núcleos' },
  'pin-guard': { name: 'Prego de Defesa', icon: 'item-pin-guard.webp', category: 'Selos & Núcleos' },
  'pin-aim': { name: 'Prego de Precisão', icon: 'item-pin-aim.webp', category: 'Selos & Núcleos' },
  'pin-resist': { name: 'Prego de Resistência', icon: 'item-pin-resist.webp', category: 'Selos & Núcleos' },
  'pin-oath': { name: 'Prego da Jura', icon: 'item-pin-oath.webp', category: 'Selos & Núcleos' },
  'glyph-pest': { name: 'Glifo da Peste', icon: 'item-glyph-pest.webp', category: 'Selos & Núcleos' },
  'glyph-void': { name: 'Glifo do Vazio', icon: 'item-glyph-void.webp', category: 'Selos & Núcleos' },
  'core-pest': { name: 'Núcleo da Peste · Raro', icon: 'item-core-pest.webp', category: 'Selos & Núcleos' },
  'core-void': { name: 'Núcleo do Vazio · Épico', icon: 'item-core-void.webp', category: 'Selos & Núcleos' },
  'curse-core': { name: 'Núcleo de Maldição', icon: 'item-curse-core.webp', category: 'Selos & Núcleos' },
  awakening: { name: 'Matéria de Despertar Profano', icon: 'item-awakening.webp', category: 'Materiais' },
  marks: { name: 'Marcas de Expurgo', icon: 'item-marks.webp', category: 'Materiais' },
  energy: { name: 'Frasco de Energia', icon: 'item-energy.webp', category: 'Consumíveis / Baús' },
  'profaned-thread': { name: 'Fios Profanos', icon: 'item-profaned-thread.webp', category: 'Materiais' },
} as const

export type BaseStockId = keyof typeof baseStock
