import { assetUrl } from '../assets'
import { balance } from '../content/balance'
import { zones } from '../content/campaign'
import { equipmentTier, equipmentTiers, tierChallengeZone, tierExtraPieces } from '../content/equipment-tiers'
import { equipmentRateKeys, equipmentRateNames, materialSpec, relicAttributes, relicSets, relicSpec, recruitsRelics, type RelicId, type StockId } from '../content/relics'
import { craftingDetails, type CraftMethod } from '../domain/crafting'
import { evolutionDetails, transferCompatibility, transferDetails } from '../domain/equipment-migration'
import { baseRelicAttributes, equipmentBonuses, gemSlotsFor, rarityFor } from '../domain/equipment-scaling'
import type { Profile } from '../domain/profile'
import { dismantleRewards, equipped, type Relic } from '../domain/relicary'
import { smithingDetails, type SmithingAction } from '../domain/smithing'
import { strengtheningCosts, strengtheningDetails } from '../domain/strengthening'
import { safe } from './html'
import { rarityLabel } from './rarity'

export interface RelicSmithViewState {
  mode?: SmithingAction['kind']
  dismantle?: string
  sale?: string
  strengthening?: { key: string; feedback: string }
  setMark?: string
  transferTarget?: string
  migration?: { key: string; kind: 'evolution' | 'transfer'; feedback?: string }
}

export const gearStatNames = { hp: 'Vida', power: 'Ataque', defense: 'Defesa', precision: 'Precisão', resistance: 'Resistência', affinity: 'Afinidade' } as const
const percent = new Intl.NumberFormat('pt-BR', { style: 'percent', maximumFractionDigits: 2 })
export const gearAmount = new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 2 })

export function attributeSummary(bonus: ReturnType<typeof equipmentBonuses>): string {
  return [
    ...[...relicAttributes, 'affinity' as const].filter((key) => bonus[key]).map((key) => `+${gearAmount.format(bonus[key])} ${gearStatNames[key]}`),
    ...equipmentRateKeys.filter((key) => bonus[key]).map((key) => `+${percent.format(bonus[key])} ${equipmentRateNames[key]}`),
  ].join(' · ')
}

function averageStrengtheningCost({ attempts, average }: ReturnType<typeof strengtheningCosts>): string {
  return `${gearAmount.format(attempts)} tentativa(s) · ${gearAmount.format(average.credits)} Créditos · ${gearAmount.format(average.ash)} Cinzas · ${gearAmount.format(average.catalyst)} Icor ou Pedras`
}

export function strengtheningView(profile: Profile, item: Relic, state: RelicSmithViewState): string {
  const plan = strengtheningDetails(profile, item)
  const feedback = state.strengthening?.key === item.key ? state.strengthening.feedback : ''
  const config = balance.enhancement.refine
  const tiers = config.successByRank.map((chance, index) => `<li><b>+${index + 1} · ${percent.format(chance)}</b>
    <span>${averageStrengtheningCost(strengtheningCosts(index + 1))}</span></li>`).join('')
  return `<div class="strengthening-panel">
    <div role="status">${feedback ? `<p>${safe(feedback)}</p>` : ''}</div>
    ${plan ? `
    <p><strong>+${item.refine} → +${plan.next.refine} · ${percent.format(plan.chance)} de sucesso</strong> · Chance inicial ${percent.format(plan.baseChance)}</p>
    <p>${plan.chance === 1 ? 'Próxima tentativa garantida.' : `Proteção de azar da peça · ${plan.failures}/${config.pity.guaranteeAfter} falhas · +${gearAmount.format(config.pity.chancePerFailure * 100)} pontos percentuais por falha.`} Em caso de falha, você gasta somente o custo da tentativa.</p>
    <div class="comparison">
      <div><small>Antes · +${item.refine}</small><span>${attributeSummary(plan.before)}</span></div>
      <div><small>Após o sucesso · +${plan.next.refine}</small><span>${attributeSummary(plan.after)}</span></div>
    </div>
    <p><b>Custo por tentativa</b> · ${plan.credits} Créditos (${gearAmount.format(profile.gold)} no saldo) ·
      ${plan.materials.map(({ name, amount, available }) => `${amount} ${name} (${gearAmount.format(available)} na bolsa)`).join(' · ')}</p>
    <p><b>Média a partir desta tentativa</b> · ${averageStrengtheningCost(plan)}</p>
    ${plan.restriction ? `<p>${plan.restriction}</p>` : ''}
    <button class="small-button" data-action="relic-refine" ${plan.restriction ? 'disabled' : ''}>Fortalecer para +${plan.next.refine}</button>`
    : `<p><strong>Fortalecimento máximo · +${config.maxRank}</strong></p>`}
    <details class="strengthening-costs"><summary>Chances iniciais e custos médios por nível</summary>
      <p>Médias com a proteção de azar a partir de zero falhas em cada nível.</p>
      <ol>${tiers}</ol>
    </details>
  </div>`
}

function recipeView(profile: Profile, id: RelicId, method: CraftMethod): string {
  const plan = craftingDetails(profile, id, method)
  const { recipe, attributes, rarity, tier, level, blueprint, restrictions, gemSlots } = plan
  if (!recipe || !attributes) return ''
  const label = method === 'fragments' ? 'Recompor manto'
    : method === 'signature' ? `Fabricar edição ${rarity} · ${recipe.credits} créditos`
      : method === 'regional' ? `Fabricar com materiais · ${recipe.credits} créditos` : `Fabricar por ${recipe.credits} créditos`
  const action = { standard: 'forge-craft', fragments: 'forge-reassemble', regional: 'forge-regional', signature: 'forge-signature' }[method]
  const price = `${profile.gold}/${recipe.credits} créditos${profile.gold < recipe.credits ? ` · faltam ${recipe.credits - profile.gold}` : ''}`
  const ingredient = ({ name, available, amount, missing, sources }: typeof plan.materials[number]) => `
    <li><b>${name} ${available}/${amount}</b>${missing ? ` <span class="loss">· faltam ${missing}</span>` : ''}
      <small>${sources.join(' · ')}</small>
    </li>`
  return `<div class="forge-recipe">
    <p>${rarityLabel(rarity)} · ${tier.label} · Nível ${level} · ${recipe.outputQuantity} peça${recipe.outputQuantity === 1 ? '' : 's'}</p>
    <p><strong>Atributos previstos</strong> · ${attributeSummary(attributes)} · ${gemSlots} encaixes</p>
    <p><strong>Origem da receita</strong> · ${recipe.origin}</p>
    <p>Desbloqueio após a primeira missão · ${price} · Sucesso garantido</p>
    ${blueprint ? `<p>Projeto reutilizável</p><ul>${ingredient(blueprint)}</ul>` : ''}
    <ul aria-label="Materiais exigidos">${plan.materials.map(ingredient).join('')}</ul>
    ${plan.materials.some(({ limited }) => limited) ? '<p>Custos limitados pelo rendimento das expedições.</p>' : ''}
    ${restrictions.length ? `<p>${restrictions.join(' ')}</p>` : ''}
    <button class="small-button" data-action="${action}" data-value="${id}" ${restrictions.length ? 'disabled' : ''}>${label}</button>
  </div>`
}

export function forgeView(profile: Profile, id: number, crafted: string): string {
  const tier = equipmentTier(id) ?? equipmentTiers[0]!
  const models: RelicId[] = tier.id === 1 ? Object.keys(recruitsRelics) as (keyof typeof recruitsRelics)[] : [tier.weapon, tier.armor]
  models.push(...tierExtraPieces(tier.id).map(({ id }) => id))
  const source = tier.id === 1 ? 'Campanha e expedições iniciais' : `${zones[tierChallengeZone].name} · Desafio ${tier.label}`
  const image = (icon: string) => `<img class="relic-icon" src="${assetUrl(icon)}" alt="" width="48" height="48">`
  const signature = tier.id === balance.crafting.signature.tier ? relicSpec(tier.weapon) : undefined
  return `<section class="panel detail-panel" aria-labelledby="tier-forge-title">
    <h2 id="tier-forge-title">Ferreiro de Selamento</h2>
    <div class="detail-actions">
      <button class="small-button" data-action="smith-equipment">Melhorias, gemas e desmonte</button>
      <button class="small-button" data-action="material-catalog">Fundir materiais</button>
      ${tier.id > 1 ? '<button class="small-button" data-action="tier-missions">Ver desafios da Torre</button>' : ''}
    </div>
    <div class="inventory-filters" aria-label="Famílias de equipamentos">${equipmentTiers.map((entry) =>
      `<button class="small-button" data-action="forge-family" data-value="${entry.id}" aria-pressed="${entry.id === tier.id}">${entry.label}</button>`).join('')}</div>
    <p>${source} · Níveis ${tier.minLevel}–${tier.maxLevel}</p>
    <p role="status">${safe(crafted)}</p>
    ${signature ? `<article class="chapter forge-signature">
      <h3 class="relic-heading">${image(signature.icon)}${signature.name} · Projeto especial</h3>
      ${recipeView(profile, tier.weapon, 'signature')}
    </article>` : ''}
    <div class="chapter-grid">${models.map((model) => {
      const spec = relicSpec(model)
      const regional = recipeView(profile, model, 'regional')
      return `<article class="chapter">
        <h3 class="relic-heading">${image(spec.icon)}${spec.name}</h3>
        <p>${relicSets[spec.setId]}</p>
        ${recipeView(profile, model, 'standard')}
        ${regional ? `<details class="loot-details"><summary>Receita com materiais do tier</summary>${regional}</details>` : ''}
        ${model === 'ash-mantle' ? `<details class="loot-details"><summary>Receita de fragmentos</summary>${recipeView(profile, model, 'fragments')}</details>` : ''}
      </article>`
    }).join('')}</div>
  </section>`
}

function smithOption(profile: Profile, item: Relic, action: SmithingAction, label: string, key: string): string {
  const plan = smithingDetails(profile, item, action)
  const costs = plan.materials.map(({ name, amount, available }) => `${name} ${available}/${amount}`)
  if (plan.credits) costs.push(`${profile.gold}/${plan.credits} créditos`)
  return `<div class="forge-option"><p>${costs.join(' · ')}</p>
    ${plan.next !== item ? `<p>Resultado · ${rarityLabel(rarityFor(plan.next))} · ${attributeSummary(plan.attributes)}</p>` : ''}
    ${plan.restriction ? `<p>${plan.restriction}</p>` : ''}
    <button class="small-button" data-action="smith-work" data-value="${key}" ${plan.restriction ? 'disabled' : ''}>${label}</button>
  </div>`
}

export function smithUpgrades(profile: Profile, item: Relic, state: RelicSmithViewState): string {
  const available = baseRelicAttributes(item.id)
  const polish = relicAttributes.filter((key) => available[key]).map((attribute) =>
    smithOption(profile, item, { kind: 'polish', attribute }, `Refinar ${gearStatNames[attribute]}`, `polish:${attribute}`))
  const enchants = equipmentRateKeys.map((rate) =>
    smithOption(profile, item, { kind: 'enchant', rate }, `Encantar · ${equipmentRateNames[rate]}`, `enchant:${rate}`))
  return `<details class="loot-details" ${state.mode === 'polish' ? 'open' : ''}><summary>Refinar atributo</summary>
      <p>Escolha um atributo de base da peça. Um novo refino substitui o anterior.</p>${polish.join('')}</details>
    <details class="loot-details" ${state.mode === 'enchant' ? 'open' : ''}><summary>Encantar peça</summary>
      <p>Um encantamento ativo por peça. Os bônus respeitam os limites de combate.</p>${enchants.join('')}</details>
    <details class="loot-details" ${state.mode === 'ascend' ? 'open' : ''}><summary>Ascensão</summary>
      <p>Eleva a raridade em uma categoria, uma vez por peça.</p>
      ${smithOption(profile, item, { kind: 'ascend' }, 'Ascender raridade', 'ascend')}</details>`
}

function migrationCost({ materials, credits }: Pick<ReturnType<typeof transferDetails>, 'materials' | 'credits'>): string {
  return [...materials.map(({ name, amount, available }) => `${name} ${available}/${amount}`), ...(credits ? [`${credits} Créditos`] : [])].join(' · ')
}

function migrationUpgrades(item: Relic): string {
  return [
    `Fortalecimento +${item.refine}`, `Grau ${item.grade}`, `Gemas ${item.pins.length}/${gemSlotsFor(item)}`,
    ...(item.refinedAttribute ? [`Refino de ${gearStatNames[item.refinedAttribute]}`] : []),
    ...(item.enchantment ? [`Encantamento de ${equipmentRateNames[item.enchantment]}`] : []),
    ...(item.edition?.attunement ? [`Sintonia de ${equipmentRateNames[item.edition.attunement]}`] : []),
  ].join(' · ')
}

export function smithMigration(profile: Profile, item: Relic, state: RelicSmithViewState): string {
  const evolution = evolutionDetails(profile, item)
  const destinations = profile.relicary.relics.filter((entry) => !transferCompatibility(item, entry))
  const target = destinations.find((entry) => entry.key === state.transferTarget)
  const transfer = target && transferDetails(profile, item, target)
  const activity = state.migration?.key === item.key ? state.migration : undefined
  const status = (kind: NonNullable<RelicSmithViewState['migration']>['kind']) =>
    activity?.kind === kind && activity.feedback ? `<p role="status">${safe(activity.feedback)}</p>` : ''
  return `
    ${evolution || activity?.kind === 'evolution' ? `<details class="loot-details" ${activity?.kind === 'evolution' ? 'open' : ''}>
      <summary>Evoluir tier</summary>${status('evolution')}
      ${evolution ? `<p><strong>${relicSpec(evolution.next.id).name}</strong> · ${evolution.tier.label} · Nível ${evolution.tier.minLevel}</p>
      <div class="comparison">
        <div><small>Antes · ${relicSpec(item.id).name}</small><span>${attributeSummary(equipmentBonuses(item))}</span></div>
        <div><small>Após a evolução</small><span>${attributeSummary(equipmentBonuses(evolution.next))}</span></div>
      </div>
      <p>${migrationUpgrades(evolution.next)}</p>
      <p>A peça evolui no mesmo lugar na bolsa. A proteção de azar reinicia.${evolution.returnedGems.length ? ' As gemas saem da peça e voltam ao estoque.' : ''}</p>
      <p><b>Custo</b> · ${migrationCost(evolution)}</p>
      ${evolution.restriction ? `<p>${evolution.restriction}</p>` : ''}
      <button class="small-button" data-action="relic-evolve" data-value="${item.id}" ${evolution.restriction ? 'disabled' : ''}>Confirmar evolução para T${evolution.tier.id}</button>`
      : '<p>Esta peça chegou ao último tier.</p>'}
    </details>` : ''}
    <details class="loot-details" ${target || activity?.kind === 'transfer' ? 'open' : ''}>
      <summary>Transferir melhorias</summary>${status('transfer')}
      <p>Escolha outra peça compatível do mesmo tier ou superior. As melhorias transferidas saem da origem.</p>
      ${destinations.length ? `<label for="relic-transfer">Peça de destino</label>
        <select id="relic-transfer"><option value="">Selecione a peça</option>${destinations.map((entry, i) =>
          `<option value="${safe(entry.key)}" ${entry === target ? 'selected' : ''}>${relicSpec(entry.id).name} · +${entry.refine} · Grau ${entry.grade} (#${i + 1})</option>`).join('')}</select>`
      : '<p>Você ainda não tem uma peça de destino compatível.</p>'}
      ${target && transfer ? `
        <div class="comparison">
          <div><small>Origem após a transferência</small><span>${migrationUpgrades(transfer.origin)}</span><span>${attributeSummary(equipmentBonuses(transfer.origin))}</span></div>
          <div><small>Destino após a transferência</small><span>${migrationUpgrades(transfer.destination)}</span><span>${attributeSummary(equipmentBonuses(transfer.destination))}</span></div>
        </div>
        <p><b>Custo</b> · ${migrationCost(transfer)}</p>
        ${transfer.move.strengthening ? '<p>A proteção de azar reinicia nas duas peças.</p>' : ''}
        ${transfer.restriction ? `<p>${transfer.restriction}</p>` : ''}
        <button class="small-button" data-action="relic-transfer" data-value="${safe(target.key)}" ${transfer.restriction ? 'disabled' : ''}>Confirmar transferência</button>` : ''}
    </details>`
}

export function dismantleYield(items: readonly Relic[]): string {
  return (Object.entries(dismantleRewards(items)) as [StockId, number][])
    .filter(([, amount]) => amount > 0).map(([id, amount]) => `${amount} × ${materialSpec(id).name}`).join(' · ')
}

export function smithDismantle(profile: Profile, item: Relic, state: RelicSmithViewState): string {
  const blocked = item.locked || equipped(profile.relicary, item.key)
  return `<div class="detail-actions"><button class="small-button" data-action="relic-ask-dismantle" data-value="${item.key}" ${blocked ? 'disabled' : ''}>Desmontar peça</button></div>
    ${state.dismantle === item.key && !blocked ? `<div class="bulk-confirm">
      <p>Desmontar ${relicSpec(item.id).name} (${rarityFor(item)}) rende ${dismantleYield([item])}. A peça será removida.</p>
      <button class="small-button" data-action="relic-dismantle-one" data-value="${item.key}">Confirmar desmonte da peça</button>
      <button class="small-button" data-action="relic-cancel-dismantle">Cancelar</button>
    </div>` : ''}`
}
