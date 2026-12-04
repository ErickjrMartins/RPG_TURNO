export const dungeonDifficulties = ['normal', 'hard', 'nightmare', 'abyssal'] as const
export type DungeonDifficulty = typeof dungeonDifficulties[number]

export const dungeonDifficultyNames: Record<DungeonDifficulty, string> = {
  normal: 'Normal', hard: 'Difícil', nightmare: 'Pesadelo', abyssal: 'Abissal',
}

export function isDungeonDifficulty(value: unknown): value is DungeonDifficulty {
  return typeof value === 'string' && Object.hasOwn(dungeonDifficultyNames, value)
}
