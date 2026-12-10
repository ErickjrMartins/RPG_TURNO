export const heroFormationSlot = 1

export function curseFormationSlot(occupied: readonly { slot: number }[]): number | undefined {
  return [4, 3, 5, 2, 0].find((slot) => !occupied.some((unit) => unit.slot === slot))
}
