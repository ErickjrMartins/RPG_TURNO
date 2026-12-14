import { assetUrl, combatantArt } from '../assets'
import { regions, zones, zonesIds, type ZoneId } from '../content/campaign'
import { materialOrigins } from '../content/material-sources'
import { materialSpec, type StockId } from '../content/materials'
import { zoneUnlocked } from '../domain/campaign'
import { encounterBoss, encounterScale } from '../domain/enemy-scaling'
import { expeditionMaterials, type MaterialSource } from '../domain/material-expeditions'
import type { Profile } from '../domain/profile'
import { safe } from './html'

const locations = {
  watch: [23, 79, 'Quarentena'],
  hollow: [42, 71, 'Túnel'],
  core: [44, 41, 'Subestação'],
  drowned: [63, 67, 'Galeria'],
  mothvault: [77, 49, 'Cisterna'],
  frostpath: [70, 24, 'Geada'],
  observatory: [90, 17, 'Torre'],
  nest: [17, 26, 'Ninho'],
} as const satisfies Record<ZoneId, readonly [number, number, string]>

export function nextExpedition(profile: Profile): ZoneId {
  return zonesIds.find((id) => id !== 'nest' && zoneUnlocked(profile, id) && !profile.campaign.zones[id]?.clears) ?? 'watch'
}

export function mapView(profile: Profile, selected: ZoneId, sources: readonly MaterialSource[]): string {
  const next = nextExpedition(profile)
  const highlighted = new Set(sources.map(({ selection }) => selection.encounter))
  const lines = zonesIds.flatMap((id) => {
    const from = zones[id].prerequisite
    if (from === 'gate') return []
    const [x, y] = locations[from]
    const [endX, endY] = locations[id]
    const dy = (endY - y) / 1.7
    return `<i class="map-segment" data-open="${zoneUnlocked(profile, id)}" style="left:${x}%;top:${y}%;width:${Math.hypot(endX - x, dy)}%;rotate:${Math.atan2(dy, endX - x)}rad"></i>`
  })
  return `<section class="expedition-chart panel" aria-label="Mapa de Alvor">
    <div class="expedition-map">
      <img class="expedition-map-art" src="${assetUrl('expedition-map.webp')}" alt="" decoding="async">
      <div class="map-routes" aria-hidden="true">${lines.join('')}</div>
      ${zonesIds.map((id) => {
        const [x, y, shortName] = locations[id]
        const status = profile.campaign.zones[id]?.clears ? 'clear' : zoneUnlocked(profile, id) ? id === next ? 'next' : 'open' : 'locked'
        const label = status === 'clear' ? 'Purificada' : status === 'next' ? 'Próxima missão' : status === 'open' ? 'Disponível' : 'Bloqueada'
        const mark = status === 'clear' ? '✓' : status === 'locked' ? '×' : status === 'next' ? '➜' : '◆'
        return `<button class="map-pin" style="--x:${x}%;--y:${y}%" data-action="map-zone" data-value="${id}" data-status="${status}" data-source="${highlighted.has(id)}"
          aria-controls="map-location" aria-pressed="${selected === id}" aria-label="${safe(zones[id].name)} · ${label}${highlighted.has(id) ? ' · fonte do material' : ''}">
          <i aria-hidden="true">${mark}</i><span aria-hidden="true">${shortName}</span>
        </button>`
      }).join('')}
    </div>
    <div class="map-key" aria-label="Legenda">
      <span data-status="clear">✓ Purificada</span><span data-status="next">➜ Próxima missão</span><span>◆ Disponível</span><span data-status="locked">× Bloqueada</span>
      ${highlighted.size ? '<span class="map-source-key">◇ Fonte do material</span>' : ''}
    </div>
  </section>`
}

export function huntView(item: StockId, sources: readonly MaterialSource[], active?: string): string {
  const { icon, name } = materialSpec(item)
  const primary = sources.find(({ key }) => key === active) ?? sources[0]
  const origins = materialOrigins(item)
  const sourceButton = (source: MaterialSource) => `<button class="small-button" data-action="map-source" data-value="${source.key}" aria-pressed="${source.key === primary?.key}">${safe(source.name)}</button>`
  return `<section class="panel map-hunt" aria-label="Busca de material">
    <img src="${assetUrl(icon)}" width="44" height="44" alt="">
    <div><strong>${safe(name)}</strong>
      ${primary ? `<p>${safe(primary.blocked ?? 'Fonte disponível na campanha.')}</p>${sourceButton(primary)}` : '<p>Consulte as outras formas de obtenção.</p>'}
    </div>
    <button class="small-button" data-action="forge-from-map">Voltar à Forja</button>
    ${sources.length > 1 ? `<details class="loot-details"><summary>Outros locais de obtenção</summary><div class="detail-actions">${sources.filter(({ key }) => key !== primary?.key).map(sourceButton).join('')}</div></details>` : ''}
    ${origins.length ? `<details class="loot-details"><summary>Regiões e oficina</summary><p>${origins.map(safe).join(' · ')}</p></details>` : ''}
  </section>`
}

export function mapEncounter(profile: Profile, id: ZoneId, challenge: boolean, track?: StockId): string {
  const spec = zones[id]
  const boss = encounterBoss(encounterScale({ encounter: id, challenge: challenge ? true : undefined }))!
  const materials = expeditionMaterials(profile, { encounter: id, challenge: challenge ? true : undefined })
  const ordered = [...new Set([...(Object.keys(spec.loot) as StockId[]).filter((item) => materials.has(item)), ...materials])]
  if (track && materials.has(track)) ordered.unshift(track)
  return `<div class="map-boss">
    <img src="${combatantArt(`portrait-${spec.core.art}`)}" alt="" width="66" height="66">
    <div><small>${regions[spec.region]}</small><strong>${safe(boss.name)}</strong>
      <p>Nv. ${boss.level} · Poder recomendado <b>${(boss.recommendedPower ?? 0).toLocaleString('pt-BR')}</b></p></div></div>
    <div class="map-materials" aria-label="Materiais da expedição">${[...new Set(ordered)].slice(0, 8).map((item) => {
      const material = materialSpec(item)
      return `<span data-material="${item}" data-tracked="${track === item}"><img src="${assetUrl(material.icon)}" width="28" height="28" alt="">${safe(material.name)}</span>`
    }).join('')}</div>`
}
