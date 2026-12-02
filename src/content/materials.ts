export const stock = {
  ash: { name: 'Cinzas de Maldição', category: 'Materiais' },
  ichor: { name: 'Coágulos de Icor', category: 'Materiais' },
  graft: { name: 'Selo de Enxerto', category: 'Selos & Núcleos' },
  'pin-power': { name: 'Prego de Ataque', category: 'Selos & Núcleos' },
  'pin-life': { name: 'Prego de Vida', category: 'Selos & Núcleos' },
  'pin-guard': { name: 'Prego de Defesa', category: 'Selos & Núcleos' },
  'pin-aim': { name: 'Prego de Precisão', category: 'Selos & Núcleos' },
  'pin-resist': { name: 'Prego de Resistência', category: 'Selos & Núcleos' },
  'pin-oath': { name: 'Prego da Jura', category: 'Selos & Núcleos' },
  'glyph-pest': { name: 'Glifo da Peste', category: 'Selos & Núcleos' },
  'glyph-void': { name: 'Glifo do Vazio', category: 'Selos & Núcleos' },
  'core-pest': { name: 'Núcleo da Peste · Raro', category: 'Selos & Núcleos' },
  'core-void': { name: 'Núcleo do Vazio · Épico', category: 'Selos & Núcleos' },
  'curse-core': { name: 'Núcleo de Maldição', category: 'Selos & Núcleos' },
  awakening: { name: 'Matéria de Despertar Profano', category: 'Materiais' },
  marks: { name: 'Marcas de Expurgo', category: 'Materiais' },
  energy: { name: 'Frasco de Energia', category: 'Consumíveis / Baús' },
  'profaned-thread': { name: 'Fios Profanos', category: 'Materiais' },
} as const

export type StockId = keyof typeof stock
