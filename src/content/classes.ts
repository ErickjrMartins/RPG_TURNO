import { combatantArt } from '../assets'

export interface Attributes {
  hp: number
  power: number
  defense: number
  speed: number
}

export const classes = {
  warrior: {
    name: 'Vanguarda',
    feminineName: 'Vanguarda',
    role: 'Defesa e controle',
    description: 'Empunha uma lâmina ritual e usa proteção tática para segurar a linha de frente.',
    personality: 'Protege os seus com firmeza e encara a ameaça de frente.',
    entranceLine: 'Fiquem atrás de mim. Quero ver ele tentar.',
    resource: 'Ímpeto',
    icon: '⚔︎',
    color: '#dcaf7a',
    attributes: { hp: 138, power: 25, defense: 12, speed: 7 },
  },
  archer: {
    name: 'Atirador',
    feminineName: 'Atiradora',
    role: 'Precisão e dano',
    description: 'Rastreia a Mácula com um arco recurvo selado e marca pontos fracos da maldição.',
    personality: 'Provoca com humor seco enquanto calcula o próximo disparo.',
    entranceLine: 'Já escolheu onde vai cair?',
    resource: 'Concentração',
    icon: '➶',
    color: '#b9ce9d',
    attributes: { hp: 105, power: 28, defense: 7, speed: 13 },
  },
  mage: {
    name: 'Canalizador',
    feminineName: 'Canalizadora',
    role: 'Magia e suporte',
    description: 'Conduz a energia do Véu por um bastão ritual para atacar em área e curar aliados.',
    personality: 'Fala pouco e mantém a calma quando o Véu se agita.',
    entranceLine: 'O Véu já ouviu o seu nome.',
    resource: 'Foco',
    icon: '✧',
    color: '#c9aadf',
    attributes: { hp: 112, power: 27, defense: 5, speed: 10 },
  },
} as const

export type ClassId = keyof typeof classes
export type Presentation = 'masculine' | 'feminine'

export const classIds = Object.keys(classes) as ClassId[]

export function className(classId: ClassId, presentation: Presentation): string {
  const heroClass = classes[classId]
  return presentation === 'feminine' ? heroClass.feminineName : heroClass.name
}

export function heroArt(classId: ClassId, presentation: Presentation): string {
  const refined = (classId === 'mage' && presentation === 'feminine') || (classId === 'warrior' && presentation === 'masculine')
  const suffix = refined ? 'portrait-refined' : 'portrait-hd'
  return combatantArt(`${classId}-${presentation}-${suffix}`)
}

export function heroSelectionArt(classId: ClassId, presentation: Presentation): string {
  if (classId === 'mage' && presentation === 'feminine') return combatantArt('mage-feminine-portrait-full')
  return heroArt(classId, presentation)
}
