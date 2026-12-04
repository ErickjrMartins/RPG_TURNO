import { balance } from '../content/balance'
import { relicSpec } from '../content/relics'
import { craftMethodFor, recipeFor } from './crafting'
import { grantCredits, merchantBlock } from './economy'
import type { Profile } from './profile'
import { addStock, equipped, findRelic, type Relic } from './relicary'

export function saleDetails(profile: Profile, item: Relic, now: number) {
  const share = balance.economy.resaleFraction
  const basePrice = Math.floor(relicSpec(item.id).saleValue * share)
  const crafted = item.edition?.source === 'craft'
  const recipe = crafted ? recipeFor(item.id, craftMethodFor(item.edition?.recipeId)) : undefined
  const price = item.edition?.source === 'commission' ? 0
    : crafted ? Math.min(basePrice, Math.floor((recipe?.credits ?? 0) * share / (recipe?.outputQuantity ?? 1))) : basePrice
  const restriction = profile.pending || !profile.completed.includes('ruins') ? 'A venda está disponível na base após a primeira missão.'
    : item.locked || equipped(profile.relicary, item.key) ? 'Desequipe e desbloqueie a peça para vender.'
      : price === 0 ? 'A peça pode ser desmontada na Forja.' : merchantBlock(profile, price, now)
  return { price, restriction, gems: item.pins.length }
}

export function sellRelic(profile: Profile, key: string, expectedPrice: number, now: number): Profile {
  const item = findRelic(profile.relicary, key)
  const { price, restriction } = saleDetails(profile, item, now)
  if (restriction) throw new Error(restriction)
  if (price !== expectedPrice) throw new Error('O preço mudou. Confira o novo valor da venda.')
  const gems: Parameters<typeof addStock>[1] = {}
  for (const pin of item.pins) gems[pin] = (gems[pin] ?? 0) + 1
  const relicary = addStock(profile.relicary, gems)
  return {
    ...grantCredits(profile, price, now, 'merchant'),
    relicary: { ...relicary, relics: relicary.relics.filter(({ key: id }) => id !== key) },
  }
}
