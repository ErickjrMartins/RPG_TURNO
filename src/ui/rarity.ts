import { balance } from '../content/balance'
import type { Rarity } from '../content/rarities'

export function rarityLabel(rarity: Rarity): string {
  return `<span class="rarity-label" style="--rarity-color:${balance.equipment.rarities[rarity].color}">${rarity}</span>`
}
