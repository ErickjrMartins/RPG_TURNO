export const enemyCategories = ['common', 'elite', 'miniBoss', 'boss', 'specialBoss'] as const
export type EnemyCategory = typeof enemyCategories[number]

export const enemyCategoryNames: Record<EnemyCategory, string> = {
  common: 'Comum', elite: 'Elite', miniBoss: 'Minichefe', boss: 'Chefe', specialBoss: 'Chefe especial',
}

export const enemyContentTypes = ['campaign', 'expedition', 'tower', 'nest', 'training', 'dungeon'] as const
export type EnemyContent = typeof enemyContentTypes[number]
export const miniBossIds = ['frost-sentinel', 'spire-sentinel'] as const
export type MiniBossId = typeof miniBossIds[number]
