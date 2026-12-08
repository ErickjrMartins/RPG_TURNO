import { dungeonDifficultyNames } from '../content/dungeon-modes'
import { dungeonRoute } from '../content/dungeons'
import { rarityRank } from '../content/rarities'
import { materialSpec } from '../content/relics'
import { commissionOffers } from '../domain/commissions'
import { rarityFor } from '../domain/equipment-scaling'
import type { Profile } from '../domain/profile'
import { safe } from './html'

export function gearGoalView(profile: Profile): string {
  const goal = profile.gearGoal
  if (!goal) return ''
  const route = dungeonRoute(goal.tier)
  const offer = commissionOffers(profile, goal.tier, goal.difficulty).find(({ id }) => id === goal.item)
  if (!route || !offer) return ''
  const obtained = profile.relicary.relics.some((item) => item.id === goal.item && rarityRank(rarityFor(item)) >= rarityRank(offer.rarity))
  const progress = obtained ? 'Já está no Relicário.'
    : `${offer.available} de ${offer.cost} selos · ${offer.wins ? `cerca de ${offer.wins} ${offer.wins === 1 ? 'vitória restante' : 'vitórias restantes'}` : 'selos reunidos'}.`
  return `<section class="panel operation-guide" aria-label="Equipamento acompanhado">
    <div><h2>${safe(offer.name)} · ${safe(offer.rarity)}</h2>
      <p>${safe(progress)}</p>
      <p>${safe(materialSpec(offer.materialId).name)} em ${safe(route.name)} · ${dungeonDifficultyNames[goal.difficulty]}.</p></div>
    <div class="goal-actions">
      <button class="small-button" data-action="show-commission">Ver encomenda</button>
      <button class="small-button" data-action="clear-commission">Desafixar</button>
    </div>
  </section>`
}
