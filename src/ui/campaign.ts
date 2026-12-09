import { gearGoalView } from './gear-goal'
import { balance } from '../content/balance'
import { encounters } from '../content/adventure'
import { baseName } from '../content/city'
import { coreExchange, dailyEnergy, regions, zones, zonesIds, type Region } from '../content/campaign'
import { advancedTiers, tierChallengeZone } from '../content/equipment-tiers'
import type { DungeonDifficulty } from '../content/dungeon-modes'
import { materialSpec, stock } from '../content/relics'
import { energyLeft, tierChallengeBlock, zoneUnlocked } from '../domain/campaign'
import { creditsRemaining } from '../domain/economy'
import type { Profile } from '../domain/profile'
import { safe } from './html'
import { expeditionLootOdds, lootHistory } from './loot'
import { enemyPreview } from './enemy-preview'
import { dungeonsView } from './dungeons'

export function missionsView(profile: Profile, challenge: boolean, size: number, error: string, dungeonMode: DungeonDifficulty = 'normal', dungeonMessage = '', commissionTier?: number): string {
  const now = Date.now()
  const energy = energyLeft(profile.campaign, now)
  const { stock: bag } = profile.relicary
  return `<section class="view-width base-screen" aria-labelledby="mission-title">
    <button class="back" data-action="camp">← &nbsp; ${baseName}</button>
    <div class="base-head"><div><div class="eyebrow"><span></span> DISTRITO INTERDITADO</div><h1 id="mission-title">Expedições</h1></div>
      <span class="resource-chip">Energia diária ${energy}/${dailyEnergy} · ${bag.marks ?? 0} Marcas de Expurgo</span></div>
    <p class="form-error" role="status">${safe(error)}</p>
    <p>Créditos disponíveis em repetições hoje · ${creditsRemaining(profile, 'repeat', now)}/${balance.economy.repeatCreditsPerDay}. As primeiras vitórias têm prêmio próprio.</p>
    ${gearGoalView(profile)}
    <div class="detail-actions"><a class="small-button" href="#dungeon-title">Ver Masmorras por tier</a></div>
    <section class="panel detail-panel">
      <h2>Zonas de Quarentena</h2>
      <div class="detail-actions"><button class="small-button" data-action="challenge" aria-pressed="${challenge}">Romper Selo</button>
        <p>Romper Selo aumenta Ataque e Vida dos inimigos e melhora as recompensas. Na ${zones[tierChallengeZone].name}, a seleção de desafio comum enfrenta o nível ${balance.enemies.towerLevel}. Cada desafio de tier tem seu próprio nível fixo.</p>
        <p>Novas purificações podem render versões de raridade mais alta. As maiores raridades aparecem nos desafios das zonas avançadas.</p>
        ${bag.energy ? `<button class="small-button" data-action="energy" ${energy >= dailyEnergy ? 'disabled' : ''}>Usar Frasco de Energia · ${bag.energy}</button>` : ''}</div>
      ${(Object.keys(regions) as Region[]).map((region) => `<div class="region-chapter terrain-${region}">
      <h3>${regions[region]}</h3><div class="chapter-grid">${zonesIds.filter((id) => id !== 'nest' && zones[id].region === region).map((id) => {
        const spec = zones[id]
        const current = profile.campaign.zones[id]
        const open = zoneUnlocked(profile, id)
        const next = encounters[spec.prerequisite].name
        return `<article class="chapter">
          <div class="eyebrow">${current ? `${current.stars}/3 estrelas · ${current.clears} conclusões` : 'SOLO'}</div>
          <h4>${spec.name}</h4><p>${spec.intro}</p>
          <p>Nota máxima: até ${spec.ratingRounds} rodadas, todos os aliados vivos e até 1 Corrosão.</p>
          <p>${current ? 'Primeira Purificação resgatada.' : 'Primeira Purificação: +3 Icor e 1 Núcleo de Maldição.'}</p>
          ${enemyPreview({ encounter: id, challenge: challenge ? true : undefined })}
          ${expeditionLootOdds(profile, id, challenge)}
          ${id === 'watch' && current?.rescued ? '<p>Nara foi evacuada para a Central.</p>' : ''}
          ${id === 'frostpath' && current?.dodged ? '<p>A equipe evitou a emboscada do Lince do Degelo.</p>' : ''}
          ${id === 'mothvault' && current?.covered ? '<p>A equipe interceptou o Estouro de Escamas.</p>' : ''}
          ${id === 'drowned' && current?.drained ? '<p>Comporta operada e passagem drenada.</p>' : ''}
          ${id === 'core' && current?.isolated ? '<p>Relés isolados. A rede voltou a funcionar.</p>' : ''}
          ${id === 'hollow' && current?.signalRestored ? '<p>Sinal recuperado. A Central recebeu as coordenadas da Subestação.</p>' : ''}
          <div class="detail-actions">
            ${id === 'watch' && open && !current?.rescued ? '<button class="small-button" data-action="quarantine-rescue">Resgatar socorrista</button>' : ''}
            ${id === 'frostpath' && open && !current?.dodged ? '<button class="small-button" data-action="frost-ambush">Operação Passos na Geada</button>' : ''}
            ${id === 'mothvault' && open && !current?.covered ? '<button class="small-button" data-action="cistern-cover">Operação Escamas do Véu</button>' : ''}
            ${id === 'drowned' && open && !current?.drained ? '<button class="small-button" data-action="gallery-floodgate">Operar as comportas</button>' : ''}
            ${id === 'core' && open && !current?.isolated ? '<button class="small-button" data-action="substation-isolation">Isolar os relés</button>' : ''}
            ${id === 'hollow' && open && !current?.signalRestored ? '<button class="small-button" data-action="tunnel-signal">Recuperar o sinal</button>' : ''}
            <button class="small-button" data-action="expedition" data-value="${id}" ${open ? '' : 'disabled'}>${open ? 'Iniciar capítulo' : `Requer ${next}`}</button>
            <button class="small-button" data-action="sweep" data-value="${id}" ${current?.stars === 3 && energy ? '' : 'disabled'}>Varredura · 1 energia</button>
          </div>
        </article>`
      }).join('')}</div></div>`).join('')}
    </section>
    ${dungeonsView(profile, dungeonMode, dungeonMessage, commissionTier, now)}
    <section class="panel detail-panel" aria-labelledby="tier-challenge-title">
      <h2 id="tier-challenge-title">Desafios da ${zones[tierChallengeZone].name}</h2>
      <p>Ganhe resíduos para a Forja ao vencer. Depois da primeira purificação da Torre, também podem cair peças do tier escolhido.</p>
      <div class="chapter-grid">${advancedTiers.map((tier) => {
        const blocked = tierChallengeBlock(profile, tier.id)
        return `<article class="chapter"><h3>${tier.label}</h3><p>Nível fixo ${tier.minLevel} · +${balance.loot.tierResiduePerClear} ${materialSpec(tier.materialId).name}</p>
          ${enemyPreview({ encounter: tierChallengeZone, challenge: true, tier: tier.id })}
          ${expeditionLootOdds(profile, tierChallengeZone, true, tier.id)}
          <div class="detail-actions"><button class="small-button" data-action="tier-expedition" data-value="${tier.id}" ${blocked ? 'disabled' : ''}>${blocked ?? 'Iniciar desafio'}</button></div>
        </article>`
      }).join('')}</div>
    </section>
    <div class="base-tools">
      <section class="panel detail-panel">
        <div class="eyebrow">PROTÓTIPO LOCAL</div><h2>Ninhos de Calamidade</h2>
        <p>O herói lidera aliados controlados pelo jogo em uma equipe de 2 a 4 participantes. Cada posição tem seu próprio espólio. O núcleo anuncia quando um Abismo pode partir sua barreira.</p>
        ${enemyPreview({ encounter: 'nest', challenge: challenge ? true : undefined, teamSize: size })}
        ${expeditionLootOdds(profile, 'nest', challenge)}
        <div class="detail-actions" aria-label="Tamanho da equipe">${[2, 3, 4].map((number) => `<button class="small-button" data-action="nest-size" data-value="${number}" aria-pressed="${size === number}">${number} participantes</button>`).join('')}</div>
        <button class="button primary" data-action="expedition" data-value="nest" ${zoneUnlocked(profile, 'nest') ? '' : 'disabled'}>${zoneUnlocked(profile, 'nest') ? `Entrar no ${zones.nest.name}` : `Requer ${zones.watch.name}`}</button>
      </section>
      <section class="panel detail-panel">
        <h2>Altar de Trocas</h2>
        <p>${profile.campaign.zones.nest?.clears ? 'Escolha o núcleo para sua linhagem.' : 'Purifique o Ninho para abrir o Altar.'}</p>
        <div class="detail-actions">${(['pest', 'void'] as const).map((id) => `<button class="small-button" data-action="core" data-value="${id}" ${(bag.marks ?? 0) >= coreExchange && profile.campaign.zones.nest?.clears ? '' : 'disabled'}>${stock[`core-${id}`].name} · ${coreExchange} Marcas</button>`).join('')}</div>
      </section>
    </div>
    ${lootHistory(profile)}
  </section>`
}
