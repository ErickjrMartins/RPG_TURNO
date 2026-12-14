import { gearGoalView } from './gear-goal'
import { balance } from '../content/balance'
import { encounters } from '../content/adventure'
import { baseName } from '../content/city'
import { coreExchange, dailyEnergy, zones, type ZoneId } from '../content/campaign'
import { advancedTiers, tierChallengeZone } from '../content/equipment-tiers'
import type { DungeonDifficulty } from '../content/dungeon-modes'
import { materialSpec, stock } from '../content/relics'
import { energyLeft, tierChallengeBlock, zoneUnlocked } from '../domain/campaign'
import { creditsRemaining } from '../domain/economy'
import { firstForgeOpen, firstForgeZone } from '../domain/first-forge'
import type { Profile } from '../domain/profile'
import { safe } from './html'
import { expeditionLootOdds, lootHistory } from './loot'
import { enemyPreview } from './enemy-preview'
import { dungeonsView } from './dungeons'
import { huntView, mapEncounter, mapView, nextExpedition } from './expedition-map'
import type { MaterialSource } from '../domain/material-expeditions'
import type { StockId } from '../content/materials'

function locationView(profile: Profile, id: ZoneId, challenge: boolean, size: number, energy: number, material?: StockId): string {
  const spec = zones[id]
  const current = profile.campaign.zones[id]
  const open = zoneUnlocked(profile, id)
  const next = encounters[spec.prerequisite].name
  return `<article class="chapter map-location" id="map-location" aria-labelledby="map-location-title">
    <div class="eyebrow">${current ? `${current.stars}/3 estrelas · ${current.clears} conclusões` : id === 'nest' ? '2–4 PARTICIPANTES' : 'SOLO'}</div>
    <h3 id="map-location-title">${spec.name}</h3><p>${spec.intro}</p>
    ${id === firstForgeZone && firstForgeOpen(profile) ? '<p class="tutorial-callout"><strong>Primeira melhoria</strong> A primeira vitória garante os materiais que faltam para o Manto de Vigília.</p>' : ''}
    ${mapEncounter(profile, id, challenge, material)}
    <p>Nota máxima: até ${spec.ratingRounds} rodadas, ${id === 'nest' ? 'até um aliado caído' : 'todos os aliados vivos'} e até 1 Corrosão.</p>
    <p>${id === 'nest' ? 'Cada participante tem seu próprio espólio.' : current ? 'Primeira Purificação resgatada.' : 'Primeira Purificação: +3 Icor e 1 Núcleo de Maldição.'}</p>
    ${enemyPreview({ encounter: id, challenge: challenge ? true : undefined, teamSize: size })}
    ${expeditionLootOdds(profile, id, challenge)}
    ${id === 'watch' && current?.rescued ? '<p>Nara foi evacuada para a Central.</p>' : ''}
    ${id === 'frostpath' && current?.dodged ? '<p>A equipe evitou a emboscada do Lince do Degelo.</p>' : ''}
    ${id === 'mothvault' && current?.covered ? '<p>A equipe interceptou o Estouro de Escamas.</p>' : ''}
    ${id === 'drowned' && current?.drained ? '<p>Comporta operada e passagem drenada.</p>' : ''}
    ${id === 'core' && current?.isolated ? '<p>Relés isolados. A rede voltou a funcionar.</p>' : ''}
    ${id === 'hollow' && current?.signalRestored ? '<p>Sinal recuperado. A Central recebeu as coordenadas da Subestação.</p>' : ''}
    <div class="detail-actions">
      ${id === 'nest' ? [2, 3, 4].map((number) => `<button class="small-button" data-action="nest-size" data-value="${number}" aria-pressed="${size === number}">${number} participantes</button>`).join('') : ''}
      ${id === 'watch' && open && !current?.rescued ? '<button class="small-button" data-action="quarantine-rescue">Resgatar socorrista</button>' : ''}
      ${id === 'frostpath' && open && !current?.dodged ? '<button class="small-button" data-action="frost-ambush">Operação Passos na Geada</button>' : ''}
      ${id === 'mothvault' && open && !current?.covered ? '<button class="small-button" data-action="cistern-cover">Operação Escamas do Véu</button>' : ''}
      ${id === 'drowned' && open && !current?.drained ? '<button class="small-button" data-action="gallery-floodgate">Operar as comportas</button>' : ''}
      ${id === 'core' && open && !current?.isolated ? '<button class="small-button" data-action="substation-isolation">Isolar os relés</button>' : ''}
      ${id === 'hollow' && open && !current?.signalRestored ? '<button class="small-button" data-action="tunnel-signal">Recuperar o sinal</button>' : ''}
      <button class="button primary" data-action="expedition" data-value="${id}" ${open ? '' : 'disabled'}>${open ? id === 'nest' ? `Entrar no ${spec.name}` : 'Iniciar capítulo' : `Requer ${next}`}</button>
      ${id !== 'nest' ? `<button class="small-button" data-action="sweep" data-value="${id}" ${current?.stars === 3 && energy ? '' : 'disabled'}>Varredura · 1 energia</button>` : ''}
    </div>
    </article>`
}

export function missionsView(profile: Profile, challenge: boolean, size: number, error: string, dungeonMode: DungeonDifficulty = 'normal', dungeonMessage = '', commissionTier?: number, selected = nextExpedition(profile), hunt?: { item: StockId; sources: MaterialSource[]; active?: string }): string {
  const now = Date.now()
  const energy = energyLeft(profile.campaign, now)
  const { stock: bag } = profile.relicary
  return `<section class="view-width base-screen expedition-screen" aria-labelledby="mission-title">
    <button class="back" data-action="camp">← &nbsp; ${baseName}</button>
    <div class="base-head"><div><div class="eyebrow"><span></span> DISTRITO INTERDITADO</div><h1 id="mission-title">Expedições</h1></div>
      <span class="resource-chip">Energia diária ${energy}/${dailyEnergy} · ${bag.marks ?? 0} Marcas de Expurgo</span></div>
    <p class="form-error" role="status">${safe(error)}</p>
    <p>Créditos disponíveis em repetições hoje · ${creditsRemaining(profile, 'repeat', now)}/${balance.economy.repeatCreditsPerDay}. As primeiras vitórias têm prêmio próprio.</p>
    ${gearGoalView(profile)}
    ${hunt ? huntView(hunt.item, hunt.sources, hunt.active) : ''}
    <div class="detail-actions"><a class="small-button" href="#dungeon-title">Ver Masmorras por tier</a></div>
    <section class="panel detail-panel">
      <h2>Zonas de Quarentena</h2>
      <div class="detail-actions"><button class="small-button" data-action="challenge" aria-pressed="${challenge}">Romper Selo</button>
        <details class="loot-details"><summary>Regras da expedição</summary>
        <p>Romper Selo aumenta Ataque e Vida dos inimigos e melhora as recompensas. Na ${zones[tierChallengeZone].name}, a seleção de desafio comum enfrenta o nível ${balance.enemies.towerLevel}. Cada desafio de tier tem seu próprio nível fixo.</p>
        <p>Novas purificações podem render versões de raridade mais alta. As maiores raridades aparecem nos desafios das zonas avançadas.</p></details>
        ${bag.energy ? `<button class="small-button" data-action="energy" ${energy >= dailyEnergy ? 'disabled' : ''}>Usar Frasco de Energia · ${bag.energy}</button>` : ''}</div>
      <div class="expedition-layout">
        ${mapView(profile, selected, hunt?.sources ?? [])}
        ${locationView(profile, selected, challenge, size, energy, hunt?.item)}
      </div>
    </section>
    ${dungeonsView(profile, dungeonMode, dungeonMessage, commissionTier, now, hunt?.sources.filter(({ selection }) => selection.difficulty === dungeonMode).flatMap(({ selection }) => selection.tier ?? []) ?? [])}
    <section class="panel detail-panel" aria-labelledby="tier-challenge-title">
      <h2 id="tier-challenge-title">Desafios da ${zones[tierChallengeZone].name}</h2>
      <p>Ganhe resíduos para a Forja ao vencer. Depois da primeira purificação da Torre, também podem cair peças do tier escolhido.</p>
      <div class="chapter-grid">${advancedTiers.map((tier) => {
        const blocked = tierChallengeBlock(profile, tier.id)
        return `<article class="chapter" id="tier-challenge-${tier.id}" data-material-source="${!!hunt?.sources.some(({ selection }) => selection.tier === tier.id && !selection.difficulty)}"><h3>${tier.label}</h3><p>Nível fixo ${tier.minLevel} · +${balance.loot.tierResiduePerClear} ${materialSpec(tier.materialId).name}</p>
          ${enemyPreview({ encounter: tierChallengeZone, challenge: true, tier: tier.id })}
          ${expeditionLootOdds(profile, tierChallengeZone, true, tier.id)}
          <div class="detail-actions"><button class="small-button" data-action="tier-expedition" data-value="${tier.id}" ${blocked ? 'disabled' : ''}>${blocked ?? 'Iniciar desafio'}</button></div>
        </article>`
      }).join('')}</div>
    </section>
    <div class="base-tools">
      <section class="panel detail-panel">
        <h2>Altar de Trocas</h2>
        <p>${profile.campaign.zones.nest?.clears ? 'Escolha o núcleo para sua linhagem.' : 'Purifique o Ninho para abrir o Altar.'}</p>
        <div class="detail-actions">${(['pest', 'void'] as const).map((id) => `<button class="small-button" data-action="core" data-value="${id}" ${(bag.marks ?? 0) >= coreExchange && profile.campaign.zones.nest?.clears ? '' : 'disabled'}>${stock[`core-${id}`].name} · ${coreExchange} Marcas</button>`).join('')}</div>
      </section>
    </div>
    ${lootHistory(profile)}
  </section>`
}
