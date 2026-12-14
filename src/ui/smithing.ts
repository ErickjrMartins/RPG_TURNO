import { assetUrl } from '../assets'
import { balance } from '../content/balance'
import { zones } from '../content/campaign'
import { equipmentTier, equipmentTiers, tierChallengeZone, tierExtraPieces } from '../content/equipment-tiers'
import { equipmentRateKeys, equipmentRateNames, gearSlots, materialSpec, relicAttributes, relicSets, relicSpec, recruitsRelics, type RelicId, type StockId } from '../content/relics'
import { rarityRank } from '../content/rarities'
import { combatPowerFor } from '../domain/combat-power'
import { craftingDetails, type CraftMethod } from '../domain/crafting'
import { evolutionDetails, transferCompatibility, transferDetails } from '../domain/equipment-migration'
import { baseRelicAttributes, equipmentBonuses, gemSlotsFor, rarityFor } from '../domain/equipment-scaling'
import { firstForgeModel, firstForgePiece } from '../domain/first-forge'
import type { Profile } from '../domain/profile'
import { dismantleRewards, equipped, type Relic } from '../domain/relicary'
import { smithingDetails, type SmithingAction } from '../domain/smithing'
import { strengtheningCosts, strengtheningDetails } from '../domain/strengthening'
import { forgePowerPreview } from './forge-preview'
import { safe } from './html'
import { rarityLabel } from './rarity'

export interface CraftAchievement {
  item: Relic
  method: CraftMethod
  quantity: number
}

export interface RelicSmithViewState {
  mode?: SmithingAction['kind']
  dismantle?: string
  sale?: string
  strengthening?: { key: string; rank: number; feedback: string; success: boolean; powerDelta: number }
  setMark?: string
  transferTarget?: string
  migration?: { key: string; kind: 'evolution' | 'transfer'; feedback?: string }
}

export const gearStatNames = { hp: 'Vida', power: 'Ataque', defense: 'Defesa', precision: 'Precisão', resistance: 'Resistência', affinity: 'Afinidade' } as const
const percent = new Intl.NumberFormat('pt-BR', { style: 'percent', maximumFractionDigits: 2 })
export const gearAmount = new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 2 })
const powerAmount = new Intl.NumberFormat('pt-BR')
const signedAmount = new Intl.NumberFormat('pt-BR', { signDisplay: 'exceptZero', maximumFractionDigits: 2 })

function direction(value: number): string { return value > 0 ? 'gain' : value < 0 ? 'loss' : 'neutral' }

function powerPreview({ before, after, label, restriction }: ReturnType<typeof forgePowerPreview>): string {
  if (after === undefined) return `<p class="forge-power-restriction">Prévia de poder · ${safe(restriction ?? '')}</p>`
  const delta = after - before
  return `<div class="forge-power" data-forge-power>
    <div><b>Poder previsto</b><small>${label}</small></div>
    <div class="forge-power-score"><span data-power-before="${before}">${powerAmount.format(before)}</span><span aria-hidden="true">→</span>
      <strong data-power-after="${after}">${powerAmount.format(after)}</strong><b class="forge-power-delta ${direction(delta)}" data-power-delta="${delta}">${signedAmount.format(delta)}</b></div>
  </div>`
}

function attributeComparison(before: ReturnType<typeof equipmentBonuses> | undefined, after: ReturnType<typeof equipmentBonuses>, left: string, right: string): string {
  const rows = [...[...relicAttributes, 'affinity' as const].map((key) => ({ key, name: gearStatNames[key], rate: false })),
    ...equipmentRateKeys.map((key) => ({ key, name: equipmentRateNames[key], rate: true }))]
    .filter(({ key }) => (before?.[key] ?? 0) !== 0 || after[key] !== 0)
    .map(({ key, name, rate }) => {
      const previous = before?.[key] ?? 0
      const current = after[key]
      const delta = Math.round((current - previous) * (rate ? 10_000 : 100)) / 100
      const format = rate ? percent : gearAmount
      return `<tr><th scope="row">${name}</th><td>${format.format(previous)}</td><td>${format.format(current)}</td>
        <td class="${direction(delta)}">${delta ? `${signedAmount.format(delta)}${rate ? ' pp' : ''}` : '—'}</td></tr>`
    }).join('')
  if (!rows) return ''
  return `<table class="forge-stats"><caption class="visually-hidden">Comparação de atributos</caption>
    <thead><tr><th scope="col">Atributo</th><th scope="col">${left}</th><th scope="col">${right}</th><th scope="col">Variação</th></tr></thead>
    <tbody>${rows}</tbody>
  </table>`
}

function achievementView(item: Relic, kind: 'craft' | 'strengthen', title: string, description: string, notable: boolean): string {
  const rarity = rarityFor(item)
  const intensity = Math.min(3, (rarityRank(rarity) >= 4 ? 2 : rarityRank(rarity) >= 2 ? 1 : 0) + Number(notable))
  return `<div class="forge-achievement" data-forge-achievement="${kind}" data-intensity="${intensity}" style="--forge-energy:${balance.equipment.rarities[rarity].color}">
    <span class="forge-achievement-icon"><img src="${assetUrl(relicSpec(item.id).icon)}" alt="" width="48" height="48"></span>
    <div class="forge-achievement-copy"><strong>${safe(title)}</strong><span>${rarityLabel(rarity)} · ${safe(description)}</span></div>
    <span class="forge-sparks" aria-hidden="true"><i></i><i></i><i></i><i></i><i></i><i></i></span>
  </div>`
}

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
  const feedback = state.strengthening?.key === item.key && state.strengthening.rank === item.refine ? state.strengthening : undefined
  const config = balance.enhancement.refine
  const tiers = config.successByRank.map((chance, index) => `<li><b>+${index + 1} · ${percent.format(chance)}</b>
    <span>${averageStrengtheningCost(strengtheningCosts(index + 1))}</span></li>`).join('')
  return `<div class="strengthening-panel">
    ${plan ? `
    <div class="forge-odds"><strong>Fortalecimento +${item.refine} → +${plan.next.refine}</strong><span class="forge-chance" data-forge-chance>${percent.format(plan.chance)} de sucesso</span></div>
    <p>Chance inicial ${percent.format(plan.baseChance)}</p>
    <p>${plan.chance === 1 ? 'Próxima tentativa garantida.' : `Proteção de azar da peça · ${plan.failures}/${config.pity.guaranteeAfter} falhas · +${gearAmount.format(config.pity.chancePerFailure * 100)} pontos percentuais por falha.`} Em caso de falha, você gasta somente o custo da tentativa.</p>
    ${attributeComparison(plan.before, plan.after, `+${item.refine} atual`, `+${plan.next.refine} após sucesso`)}
    ${powerPreview(forgePowerPreview(profile, plan.next, 'strengthen'))}
    <p><b>Custo por tentativa</b></p>
    <ul class="forge-materials" aria-label="Custo por tentativa">${materialRow({ name: 'Créditos', amount: plan.credits, available: profile.gold })}
      ${plan.materials.map(materialRow).join('')}</ul>
    <p><b>Média a partir desta tentativa</b> · ${averageStrengtheningCost(plan)}</p>
    ${plan.restriction ? `<p>${plan.restriction}</p>` : ''}
    <button class="small-button" data-action="relic-refine" ${plan.restriction ? 'disabled' : ''}>Fortalecer para +${plan.next.refine}</button>`
    : `<p><strong>Fortalecimento máximo · +${config.maxRank}</strong></p>`}
    ${feedback ? feedback.success
      ? achievementView(item, 'strengthen', `${relicSpec(item.id).name} +${item.refine}`,
        feedback.powerDelta ? `${signedAmount.format(feedback.powerDelta)} de poder total` : 'Fortalecimento concluído', item.refine % 5 === 0 || item.refine === config.maxRank)
      : `<p class="forge-attempt-failed">${safe(feedback.feedback)}</p>` : ''}
    <details class="strengthening-costs"><summary>Chances iniciais e custos médios por nível</summary>
      <p>Médias com a proteção de azar a partir de zero falhas em cada nível.</p>
      <ol>${tiers}</ol>
    </details>
  </div>`
}

function materialRow({ id, name, available, amount, sources, link = false }: { id?: StockId; name: string; available: number; amount: number; sources?: string[]; link?: boolean }): string {
  const missing = Math.max(0, amount - available)
  return `<li><div><b>${safe(name)}</b><span class="${missing ? 'loss' : 'gain'}">${gearAmount.format(available)} / ${gearAmount.format(amount)}</span></div>
    ${missing ? `<small class="loss">Faltam ${gearAmount.format(missing)}</small>` : ''}
    ${sources?.length ? `<small>${sources.map(safe).join(' · ')}</small>` : ''}
    ${link && missing && id ? `<button class="small-button" data-action="forge-source" data-value="${id}" aria-label="Onde conseguir ${safe(name)}">Onde conseguir</button>` : ''}</li>`
}

function recipeView(profile: Profile, id: RelicId, method: CraftMethod, power: number, crafted?: CraftAchievement): string {
  const plan = craftingDetails(profile, id, method)
  const { recipe, preview, attributes, rarity, tier, level, blueprint, restrictions, gemSlots } = plan
  if (!recipe || !preview || !attributes) return ''
  const label = method === 'fragments' ? 'Recompor manto'
    : method === 'signature' ? `Fabricar edição ${rarity} · ${recipe.credits} créditos`
      : method === 'regional' ? `Fabricar com materiais · ${recipe.credits} créditos` : `Fabricar por ${recipe.credits} créditos`
  const action = { standard: 'forge-craft', fragments: 'forge-reassemble', regional: 'forge-regional', signature: 'forge-signature' }[method]
  const score = forgePowerPreview(profile, preview, 'craft', power)
  const slot = score.slot
  const current = slot && profile.relicary.relics.find(({ key }) => key === profile.relicary.slots[slot])
  const success = crafted?.item.id === id && crafted.method === method ? crafted : undefined
  return `<div class="forge-recipe">
    <div class="forge-odds"><p>${rarityLabel(rarity)} · ${tier.label} · Nível ${level} · ${gemSlots} encaixes${recipe.outputQuantity > 1 ? ` · ${recipe.outputQuantity} peças` : ''}</p><span class="forge-chance" data-forge-chance>100% de sucesso</span></div>
    <div class="forge-recipe-body">
      <div>
        <p class="forge-slot">${slot ? `${gearSlots[slot]} · ` : ''}${current ? relicSpec(current.id).name : 'Slot vazio'}</p>
        ${attributeComparison(current ? equipmentBonuses(current) : undefined, attributes, 'Atual', 'Forja')}
        ${powerPreview(score)}
      </div>
      <div>
        <p><b>Materiais exigidos</b></p>
        <ul class="forge-materials" aria-label="Materiais exigidos">${recipe.credits ? materialRow({ name: 'Créditos', amount: recipe.credits, available: profile.gold }) : ''}
          ${blueprint ? materialRow({ ...blueprint, name: `${blueprint.name} (reutilizável)`, link: true }) : ''}${plan.materials.map((material) => materialRow({ ...material, link: true })).join('')}
        </ul>
        ${plan.materials.some(({ limited }) => limited) ? '<p>Custos limitados pelo rendimento das expedições.</p>' : ''}
        <p>${recipe.origin}</p>
        ${restrictions.length ? `<p class="forge-restriction">${restrictions.map(safe).join(' ')}</p>` : ''}
      </div>
    </div>
    <button class="small-button" data-action="${action}" data-value="${id}" ${restrictions.length ? 'disabled' : ''}>${label}</button>
    ${success ? achievementView(success.item, 'craft', 'Fabricação concluída',
      `${relicSpec(success.item.id).name}${success.quantity > 1 ? ` ×${success.quantity}` : ''} no Relicário`, method === 'signature') : ''}
  </div>`
}

export function forgeView(profile: Profile, id: number, selected?: RelicId, crafted?: CraftAchievement): string {
  const tier = equipmentTier(id) ?? equipmentTiers[0]!
  const models: RelicId[] = tier.id === 1 ? Object.keys(recruitsRelics) as (keyof typeof recruitsRelics)[] : [tier.weapon, tier.armor]
  models.push(...tierExtraPieces(tier.id).map(({ id }) => id))
  const model = selected && models.includes(selected) ? selected : models[0]!
  const source = tier.id === 1 ? 'Campanha e expedições iniciais' : `${zones[tierChallengeZone].name} · Desafio ${tier.label}`
  const image = (icon: string) => `<img class="relic-icon" src="${assetUrl(icon)}" alt="" width="48" height="48">`
  const spec = relicSpec(model)
  const power = combatPowerFor(profile)
  const regional = recipeView(profile, model, 'regional', power, crafted)
  const signature = tier.id === balance.crafting.signature.tier && model === tier.weapon
  const guided = model === firstForgeModel && profile.campaign.firstForge === 'supplied'
  const forgedPiece = guided && firstForgePiece(profile)
  return `<section class="panel detail-panel forge-panel" aria-labelledby="tier-forge-title">
    <header class="forge-heading">
      <span class="forge-mark" aria-hidden="true">${image('material-ore.webp')}</span>
      <div><h2 id="tier-forge-title">Fabricação</h2><p>${source} · Níveis ${tier.minLevel}–${tier.maxLevel}</p></div>
      ${tier.id > 1 ? '<button class="small-button" data-action="tier-missions">Ver desafios da Torre</button>' : ''}
    </header>
    <div class="inventory-filters workbench-tiers" data-workbench-scroll="recipe-tiers" aria-label="Famílias de equipamentos">${equipmentTiers.map((entry) =>
      `<button class="small-button" data-action="forge-family" data-value="${entry.id}" aria-pressed="${entry.id === tier.id}">${entry.label}</button>`).join('')}</div>
    <div class="workbench-layout">
      <div class="workbench-catalog" data-workbench-scroll="tier-${tier.id}" role="group" aria-label="Receitas do tier">${models.map((key) => {
        const piece = relicSpec(key)
        return `<button class="workbench-item" data-action="forge-pick" data-value="${key}" aria-pressed="${key === model}">
          ${image(piece.icon)}<div><strong>${safe(piece.name)}</strong><small>${rarityLabel(piece.rarity)}</small></div>
        </button>`
      }).join('')}</div>
      <div class="workbench-recipes">
        <article class="chapter" ${guided ? 'data-first-forge="recipe"' : ''}>
          <h3 class="relic-heading">${image(spec.icon)}${spec.name}</h3>
          ${guided ? `<p class="tutorial-callout"><strong>Primeira melhoria</strong> ${forgedPiece ? 'Seu Manto está pronto para equipar.' : 'Compare os atributos e o Poder previsto, depois fabrique seu Manto.'}</p>` : ''}
          ${forgedPiece ? '<button class="button primary" data-action="first-forge-bag">Abrir Manto na Bolsa</button>' : ''}
          <p>${relicSets[spec.setId]}</p>
          ${recipeView(profile, model, 'standard', power, crafted)}
          ${regional ? `<details class="loot-details" data-forge-recipe="${model}-regional"><summary>Receita com materiais do tier</summary>${regional}</details>` : ''}
          ${model === 'ash-mantle' ? `<details class="loot-details" data-forge-recipe="${model}-fragments"><summary>Receita de fragmentos</summary>${recipeView(profile, model, 'fragments', power, crafted)}</details>` : ''}
        </article>
        ${signature ? `<article class="chapter forge-signature">
          <h3 class="relic-heading">${image(spec.icon)}${spec.name} · Projeto especial</h3>
          ${recipeView(profile, model, 'signature', power, crafted)}
        </article>` : ''}
      </div>
    </div>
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
