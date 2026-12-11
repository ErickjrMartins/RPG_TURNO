import { assetUrl } from '../assets'
import { balance } from '../content/balance'
import { regions, zones } from '../content/campaign'
import { equipmentTier, equipmentTiers, tierChallengeZone } from '../content/equipment-tiers'
import { materialFamilies } from '../content/material-families'
import { materialSpec, materialsOfTier, type FamilyMaterial } from '../content/materials'
import { materialTasks } from '../domain/materials'
import { creditsRemaining } from '../domain/economy'
import type { Profile } from '../domain/profile'
import { safe } from './html'
import { rarityLabel } from './rarity'

export interface MaterialWorkshopState {
  tier: number
  selected: string
  message: string
}

const percent = new Intl.NumberFormat('pt-BR', { style: 'percent', maximumFractionDigits: 2 })
const sources = { region: 'Região', elite: 'Elite da expedição', boss: 'Chefe da expedição', challenge: 'Romper Selo' } as const

export function materialInfo(material: FamilyMaterial): string {
  const rule = balance.materials.families[material.family]
  const { drop } = rule
  const tier = equipmentTier(material.tier)!
  const origin = tier.id === 1 ? drop.regions.map((region) => regions[region]).join(', ')
    : `Desafio ${tier.label} na ${zones[tierChallengeZone].name}`
  const quantity = drop.min === drop.max ? String(drop.min) : `${drop.min}–${drop.max}`
  const gearUse = material.family === 'catalyst' ? ', fabricação de armas e armaduras'
    : material.family === 'ore' || material.family === 'crystal' ? ', fabricação de armas'
      : material.family === 'leather' || material.family === 'fabric' ? ', fabricação de armaduras' : ''
  return `<p>${materialFamilies[material.family].label} · ${tier.label} · ${rarityLabel(material.rarity)}</p>
    <p>Origem · ${sources[drop.source]} · ${origin}</p>
    <p>Por vitória elegível · ${quantity} un. · ${percent.format(drop.chance)} de chance</p>
    <p>Uso · ${rule.recycle.quantity} × ${materialSpec(rule.recycle.output).name}${gearUse}${tier.id < equipmentTiers.length ? ', refino para o próximo tier' : ''}</p>
    <p>Venda · ${material.price} créditos por unidade</p>`
}

export function materialWorkshop(profile: Profile, state: MaterialWorkshopState): string {
  const tierMaterials = materialsOfTier(state.tier)
  const material = tierMaterials.find(({ id }) => id === state.selected) ?? tierMaterials[0]!
  const now = Date.now()
  const tasks = materialTasks(profile, material, now)
  return `<section class="panel detail-panel" aria-labelledby="material-workshop-title">
    <h2 id="material-workshop-title">Oficina de Materiais</h2>
    <p>Limite de vendas disponível hoje · ${creditsRemaining(profile, 'merchant', now)}/${balance.economy.merchantCreditsPerDay} Créditos</p>
    <div class="inventory-filters workbench-tiers" data-workbench-scroll="material-tiers" aria-label="Tier dos materiais">${equipmentTiers.map((tier) =>
      `<button class="small-button" data-action="material-tier" data-value="${tier.id}" aria-pressed="${tier.id === state.tier}">${tier.label}</button>`).join('')}</div>
    <div class="material-workshop-layout">
      <div class="material-workshop-grid" aria-label="Materiais do tier">${tierMaterials.map((entry) =>
        `<button class="inventory-cell" data-action="material-pick" data-value="${entry.id}" aria-pressed="${entry.id === material.id}">
          <img class="relic-icon" src="${assetUrl(entry.icon)}" alt="" width="48" height="48">
          <b>${entry.name}</b><small>×${profile.relicary.stock[entry.id] ?? 0}</small>
        </button>`).join('')}</div>
      <div class="material-workshop-detail">
        <h3>${material.name}</h3>
        ${materialInfo(material)}
        <p role="status">${safe(state.message)}</p>
        ${tasks.map((task) => {
          const output = task.output ? materialSpec(task.output.id).name : undefined
          const label = task.action === 'sell' ? `Vender por ${task.credits} créditos`
            : task.action === 'refine' ? `Refinar para ${output}`
              : task.action === 'residue' ? 'Concentrar resíduos'
                : task.output?.id === 'energy' ? 'Preparar Frasco de Energia' : `Converter em ${output}`
          return `<div class="management-row"><div>
            <strong>${task.input.quantity} × ${materialSpec(task.input.id).name}${task.output ? ` → ${task.output.quantity} × ${output}` : ''}</strong>
            ${task.credits < 0 ? `<span>Taxa · ${-task.credits} Créditos</span>` : ''}
            ${task.restriction ? `<span>${task.restriction}</span>` : ''}
          </div><button class="small-button" data-action="material-work" data-value="${material.id}:${task.action}" ${task.restriction ? 'disabled' : ''}>${label}</button></div>`
        }).join('')}
      </div>
    </div>
  </section>`
}
