import { assetUrl } from '../assets'
import { baseName } from '../content/city'
import { relicSpec, type RelicId } from '../content/relics'
import { rarityFor } from '../domain/equipment-scaling'
import type { Profile } from '../domain/profile'
import { equipped, relicSpace } from '../domain/relicary'
import { safe } from './html'
import { materialWorkshop, type MaterialWorkshopState } from './materials'
import { rarityLabel } from './rarity'
import { relicDetail } from './relicary'
import { forgeView, type CraftAchievement, type RelicSmithViewState } from './smithing'

export const workbenchTabs = { recipes: 'Fabricação', upgrades: 'Melhorias', materials: 'Materiais' } as const
export type WorkbenchTab = keyof typeof workbenchTabs

export interface WorkbenchState {
  tab: WorkbenchTab
  family: number
  recipe?: RelicId
  chosen: string
  crafted?: CraftAchievement
  workshop: MaterialWorkshopState
  smith: RelicSmithViewState
}

export function workbenchPiece(profile: Profile, key: string) {
  const items = profile.relicary.relics.slice(0, relicSpace(profile.relicary).used)
  return items.find((item) => item.key === key) ?? items.find((item) => equipped(profile.relicary, item.key)) ?? items[0]
}

function upgradesView(profile: Profile, state: WorkbenchState): string {
  const item = workbenchPiece(profile, state.chosen)
  if (!item) return '<section class="panel detail-panel"><h2>Melhorias</h2><p>Coloque uma peça na Bolsa para começar.</p></section>'
  const catalog = profile.relicary.relics.slice(0, relicSpace(profile.relicary).used)
  return `<div class="workbench-layout">
    <div class="workbench-catalog" data-workbench-scroll="upgrades" role="group" aria-label="Equipamentos para melhorar">
      ${catalog.map((piece) => {
        const spec = relicSpec(piece.id)
        return `<button class="workbench-item" data-action="forge-item" data-value="${safe(piece.key)}" aria-pressed="${item.key === piece.key}">
          <img class="relic-icon" src="${assetUrl(spec.icon)}" alt="" width="48" height="48">
          <div><strong>${safe(spec.name)}${piece.refine ? ` +${piece.refine}` : ''}</strong><small>${rarityLabel(rarityFor(piece))}${equipped(profile.relicary, piece.key) ? ' · Equipada' : ''}</small></div>
        </button>`
      }).join('')}
    </div>
    ${relicDetail(profile, item, state.smith, true)}
  </div>`
}

export function workbenchView(profile: Profile, state: WorkbenchState, returnTo: 'camp' | 'relicary', error: string): string {
  const body = state.tab === 'materials' ? materialWorkshop(profile, state.workshop)
    : state.tab === 'upgrades' ? upgradesView(profile, state)
      : forgeView(profile, state.family, state.recipe, state.crafted)
  return `<section class="view-width forge-workbench" aria-labelledby="workbench-title">
    <header class="workbench-banner">
      <div class="field-hud" data-scene-hud></div>
      <div class="workbench-heading">
        <h1 id="workbench-title">Ferreiro de Selamento</h1>
        <span class="resource-chip">${profile.gold.toLocaleString('pt-BR')} Créditos</span>
      </div>
    </header>
    <nav class="workbench-nav" aria-label="Bancada do Ferreiro">
      ${Object.entries(workbenchTabs).map(([id, label]) =>
        `<button class="small-button" data-action="forge-tab" data-value="${id}" aria-pressed="${id === state.tab}">${label}</button>`).join('')}
      <button class="small-button workbench-return" data-action="forge-return" aria-label="Voltar para ${returnTo === 'relicary' ? 'a Bolsa' : `a ${baseName}`}">← ${returnTo === 'relicary' ? 'Bolsa' : 'Central'}</button>
    </nav>
    <p class="form-error" role="status">${safe(error)}</p>
    <div class="workbench-body">${body}</div>
  </section>`
}
