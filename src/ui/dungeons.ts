import { balance } from '../content/balance'
import { dungeonDifficulties, dungeonDifficultyNames, type DungeonDifficulty } from '../content/dungeon-modes'
import { dungeonRoutes } from '../content/dungeons'
import { materialSpec, type StockId } from '../content/materials'
import { commissionOffers } from '../domain/commissions'
import { dungeonBlock, dungeonExchangePlan, dungeonRewardQuote } from '../domain/dungeons'
import { creditQuote } from '../domain/economy'
import { levelFor } from '../domain/experience'
import { battleLootTables, dungeonGearOdds, dungeonItemChance } from '../domain/loot'
import type { Profile } from '../domain/profile'
import { enemyPreview } from './enemy-preview'
import { safe } from './html'
import { tableOdds } from './loot'
import { rarityLabel } from './rarity'

const chance = new Intl.NumberFormat('pt-BR', { style: 'percent', maximumFractionDigits: 2 })
const amount = new Intl.NumberFormat('pt-BR')

export function dungeonsView(profile: Profile, difficulty: DungeonDifficulty, message: string, commissionTier?: number, now = Date.now(), materialTiers: readonly number[] = []): string {
  const heroLevel = levelFor(profile.hero.xp)
  return `<section class="panel detail-panel" aria-labelledby="dungeon-title">
    <h2 id="dungeon-title">Masmorras por tier</h2>
    <p>Vença cada dificuldade para liberar a seguinte na mesma masmorra.</p>
    <div class="detail-actions" aria-label="Dificuldade das masmorras">${dungeonDifficulties.map((id) =>
      `<button class="small-button" data-action="dungeon-mode" data-value="${id}" aria-pressed="${id === difficulty}">${dungeonDifficultyNames[id]}</button>`).join('')}</div>
    ${commissionTier === undefined ? `<p role="status">${safe(message)}</p>` : ''}
    <div class="chapter-grid">${dungeonRoutes.map((route) => {
      const tier = route.tier.id
      const selection = { encounter: route.zone, tier, difficulty }
      const quote = dungeonRewardQuote(profile, selection)!
      const { rules, first, history } = quote
      const credits = creditQuote(profile, quote.gold, now, first ? undefined : 'repeat')
      const blocked = dungeonBlock(profile, tier, difficulty)
      const exchange = dungeonExchangePlan(profile, tier)!
      const miss = profile.loot?.misses[`dungeon:${quote.progress}`] ?? 0
      const gear = dungeonGearOdds(quote, heroLevel, miss)
      const offers = commissionOffers(profile, tier, difficulty)
      const mechanics = [
        rules.guard ? 'Um Vigia entra na última camada do chefe.' : '',
        rules.pulseEvery ? 'O Pulso Ritual é anunciado uma rodada antes. Abra um Abismo para interromper ou use escudos.' : '',
        rules.barrier ? 'O chefe entra com uma barreira que só um Abismo rompe.' : '',
      ].filter(Boolean)
      const supplies = (Object.entries(quote.stock) as [StockId, number][]).map(([id, value]) =>
        `${id === route.materialId ? rules.seals : value} ${materialSpec(id).name}`).join(' · ')
      const project = tier === balance.crafting.signature.tier && !profile.relicary.stock[balance.crafting.signature.blueprint]
      return `<article class="chapter" id="dungeon-tier-${tier}" data-material-source="${materialTiers.includes(tier)}">
        <div class="eyebrow">${safe(route.tier.label)} · ${dungeonDifficultyNames[difficulty]}</div>
        <h3>${safe(route.name)}</h3><p>${history ? `${history.clears} vitórias · ${history.stars}/3 estrelas` : 'Primeira vitória disponível'}</p>
        ${enemyPreview(selection)}
        ${mechanics.length ? `<ul>${mechanics.map((text) => `<li>${text}</li>`).join('')}</ul>` : ''}
        <details class="loot-details">
          <summary>Recompensas da masmorra</summary>
          <p><strong>Por vitória</strong> · ${amount.format(quote.xp)} XP · <span data-battle-credit-quote>${credits.credited} de ${quote.gold} Créditos</span> · ${quote.supplies} Provisões · ${supplies}</p>
          ${credits.dailyLoss || credits.capacityLoss ? `<p>${credits.dailyLoss ? 'A cota diária limita o pagamento. ' : ''}${credits.capacityLoss ? 'A Tesouraria está com pouco ou nenhum espaço.' : ''}</p>` : ''}
          <p><strong>Primeira vitória no modo</strong> · ${first ? `+${rules.firstSeals} ${safe(route.material)}` : 'Prêmio resgatado'}</p>
          ${project ? `<p>Projeto garantido · ${materialSpec(balance.crafting.signature.blueprint).name}</p>` : ''}
          <p>Equipamento T${tier} · ${chance.format(gear.chance)}${gear.protectedDrop ? ' · proteção ativa' : ''}</p>
          <ul>${gear.rarities.map(({ rarity, probability }) => `<li>${rarityLabel(rarity)} · ${chance.format(probability)} se cair uma peça</li>`).join('')}</ul>
          ${tableOdds(battleLootTables(selection), heroLevel)}
        </details>
        ${offers.length ? `<details class="loot-details" ${commissionTier === tier ? 'open' : ''}>
          <summary>Encomendar equipamento · ${rarityLabel(offers[0]!.rarity)}</summary>
          <p>${amount.format(offers[0]!.available)} ${safe(route.material)} no Relicário. Cada vitória rende selos, mesmo sem cair a peça escolhida.</p>
          <p>A chance indicada é a da próxima vitória para essa peça, na raridade da encomenda ou superior.</p>
          ${commissionTier === tier && message ? `<p role="status">${safe(message)}</p>` : ''}
          ${offers.map((offer) => `<div class="management-row"><div><strong>${safe(offer.name)}</strong>
            <span>${amount.format(offer.cost)} selos${offer.wins ? ` · ${amount.format(offer.wins)} ${offer.wins === 1 ? 'vitória restante' : 'vitórias restantes'} neste modo` : ''}</span>
            <span>Saque principal · ${chance.format(dungeonItemChance(quote, gear, offer.id, offer.rarity))}</span>
            ${offer.restriction ? `<span>${safe(offer.restriction)}</span>` : ''}</div>
            <div class="goal-actions">
              <button class="small-button" data-action="pin-commission" data-value="${tier}:${offer.id}"
                aria-label="Acompanhar ${safe(offer.name)}" aria-pressed="${profile.gearGoal?.item === offer.id && profile.gearGoal.tier === tier && profile.gearGoal.difficulty === difficulty}">Acompanhar</button>
              <button class="small-button" data-action="dungeon-commission" data-value="${tier}:${offer.id}" ${offer.restriction ? 'disabled' : ''}>Encomendar</button>
            </div></div>`).join('')}
        </details>` : ''}
        <div class="detail-actions">
          <button class="small-button" data-action="dungeon-enter" data-value="${tier}" ${blocked ? 'disabled' : ''}>${safe(blocked ?? 'Entrar na masmorra')}</button>
          <button class="small-button" data-action="dungeon-exchange" data-value="${tier}" ${exchange.blocked ? 'disabled' : ''}>Trocar ${exchange.cost} selos · ${materialSpec(exchange.output).name} (${exchange.available}/${exchange.cost})</button>
        </div>
      </article>`
    }).join('')}</div>
  </section>`
}
