import { gearGoalView } from './gear-goal'
import { balance } from '../content/balance'
import { baseName } from '../content/city'
import { encounters, skillsByClass, troops } from '../content/adventure'
import { equipmentSets } from '../content/equipment-sets'
import { classes } from '../content/classes'
import { familyMaterial } from '../content/materials'
import { assetUrl } from '../assets'
import { styledHero } from './events'
import { equipmentRateKeys, equipmentRateNames, gearSlots, masteryPaths, materialSpec, pins, relicCategories, relicSetBonuses, relicSets, relicSpec, stock, type GearSlot, type GlyphId, type Lineage, type PinId, type StockId } from '../content/relics'
import { combatPowerFor } from '../domain/combat-power'
import { craftMethodFor, craftingDetails } from '../domain/crafting'
import { equipmentBlock, equipmentDetails, rarityFor } from '../domain/equipment-scaling'
import { saleDetails } from '../domain/merchant'
import { attributesFor, heroGearWearer, type Profile } from '../domain/profile'
import { activeGearSets, dismantleSelection, equipRelic, equipped, glyphFamily, isStock, quickEquipSlot, relicBonuses, relicSpace, reserveEquipBlock, stockContents, type Relic } from '../domain/relicary'
import { safe } from './html'
import { equipmentSetsView, setMarkView } from './equipment-sets'
import { rarityLabel } from './rarity'
import { materialInfo } from './materials'
import { firstForgeBagGuide } from './tutorial'
import { attributeSummary, dismantleYield, gearAmount, gearStatNames, smithDismantle, smithMigration, smithUpgrades, strengtheningView, type RelicSmithViewState } from './smithing'

export const filters = ['Tudo', 'Relíquias', 'Reserva', 'Selos & Núcleos', 'Materiais', 'Consumíveis / Baús'] as const
export type RelicFilter = typeof filters[number]
const stats = gearStatNames
const slots = Object.keys(gearSlots) as GearSlot[]
const enhancement = balance.enhancement
const inventory = balance.economy.inventory
const keys = Object.keys(stats) as (keyof typeof stats)[]
const percent = new Intl.NumberFormat('pt-BR', { style: 'percent', maximumFractionDigits: 2 })
const integer = new Intl.NumberFormat('pt-BR')

function bonusText(item: Relic): string { return attributeSummary(relicBonuses(item)) }

function itemIcon(filename: string): string {
  return `<img class="relic-icon" src="${assetUrl(filename)}" alt="" width="48" height="48">`
}

function stockKey(key: string): StockId | undefined {
  const id = key.startsWith('stock:') ? key.slice(6) : undefined
  return isStock(id) ? id : undefined
}

export function relicSelection(profile: Profile, key: string, filter: RelicFilter): Relic | undefined {
  if (stockKey(key)) return undefined
  const { relicary } = profile
  const chosen = relicary.relics.find((item) => item.key === key)
  if (chosen) return chosen
  if (filter === 'Reserva') return relicary.relics[relicary.capacity]
  if (filter === 'Tudo' || filter === 'Relíquias') return relicary.relics[0]
}

function equipPowerChange(profile: Profile, item: Relic, current = combatPowerFor(profile)): number {
  const next = equipRelic(profile.relicary, item.key, quickEquipSlot(profile.relicary, item))
  return combatPowerFor({ ...profile, relicary: next }) - current
}

export function itemPreview(profile: Profile, key: string, touch = false): string {
  const id = stockKey(key)
  if (id) {
    const item = materialSpec(id)
    const material = familyMaterial(id)
    return `${itemIcon(item.icon)}<div><strong>${item.name}</strong><small>${material ? `T${material.tier} · ${rarityLabel(material.rarity)}` : item.category}</small><span>${profile.relicary.stock[id] ?? 0} no Relicário</span></div>`
  }
  const item = profile.relicary.relics.find((entry) => entry.key === key)
  if (!item) return ''
  const { name, icon, rarity, requiredLevel, tier } = equipmentDetails(item)
  const slot = quickEquipSlot(profile.relicary, item)
  const equippedItem = profile.relicary.slots[slot]
  const blocked = reserveEquipBlock(profile.relicary, key) ?? equipmentBlock(item, heroGearWearer(profile.hero))
  const status = blocked ?? (equippedItem === key ? 'Equipada' : `${touch ? 'Slot' : 'Dois cliques'} · ${gearSlots[slot]}`)
  const delta = !blocked && equippedItem !== key ? equipPowerChange(profile, item) : undefined
  return `${itemIcon(icon)}<div><strong>${name}</strong><small>${rarityLabel(rarity)} · ${tier.label} · Nv. ${requiredLevel} · Grau ${item.grade} · Refino +${item.refine}</small><span>${bonusText(item)}</span>
    ${item.setMark ? `<small>${equipmentSets[item.setMark].name}</small>` : ''}
    ${delta !== undefined ? `<span class="power-delta ${delta > 0 ? 'gain' : delta < 0 ? 'loss' : ''}">${delta > 0 ? '+' : ''}${integer.format(delta)} Poder</span>` : ''}
    <small>${status}</small></div>`
}

export function relicDetail(profile: Profile, item: Relic, smith: RelicSmithViewState, workbench = false): string {
  const { relicary } = profile
  const spec = equipmentDetails(item)
  const slot = quickEquipSlot(relicary, item)
  const current = relicary.relics.find((entry) => entry.key === relicary.slots[slot])
  const previous = current && relicBonuses(current)
  const next = relicBonuses(item)
  const deltas = [
    ...keys.map((key) => {
      const amount = Math.round((next[key] - (previous?.[key] ?? 0)) * 100) / 100
      return { name: stats[key], amount, text: gearAmount.format(amount) }
    }),
    ...equipmentRateKeys.map((key) => {
      const amount = next[key] - (previous?.[key] ?? 0)
      return { name: equipmentRateNames[key], amount, text: percent.format(amount) }
    }),
  ].filter(({ amount }) => amount)
  const { grade } = enhancement
  const firstGrade = item.grade === grade.min
  const pinSlots = spec.gemSlots
  const wearer = heroGearWearer(profile.hero)
  const reserveBlock = reserveEquipBlock(relicary, item.key)
  const blocked = reserveBlock ?? equipmentBlock(item, wearer)
  const rarity = balance.equipment.rarities[spec.rarity]
  const resonance = relicSetBonuses[spec.setId]!
  const active = activeGearSets(relicary, wearer).includes(spec.setId)
  const recipe = craftingDetails(profile, item.id, craftMethodFor(spec.recipeId)).recipe
  const sourceName = spec.source === 'legacy' ? 'Acervo anterior' : spec.source === 'test' ? 'Painel de testes'
    : spec.source === 'evolution' ? 'Evolução na Forja de Selamento'
    : spec.source === 'dungeon' ? 'Masmorras por tier'
    : spec.source === 'commission' ? 'Encomenda com selos de masmorra'
    : spec.source === 'craft' ? recipe?.origin ?? 'Forja de Selamento' : encounters[spec.source].name
  const binding = spec.boundTo ? (spec.boundTo === 'hero' ? 'Vinculada ao herói' : `Vinculada a ${troops[spec.boundTo].name}`)
    : spec.binding === 'on-equip' ? 'Vincula ao equipar' : 'Livre'
  const ingredients = recipe ? (Object.keys(recipe.materials) as StockId[]).map((id) => `${recipe.materials[id]} ${materialSpec(id).name}`) : []
  if (recipe?.credits) ingredients.push(`${recipe.credits} créditos`)
  const selectedPins = (Object.keys(pins) as PinId[]).filter((id) => (relicary.stock[id] ?? 0) > 0)
  const sale = saleDetails(profile, item, Date.now())
  const upgrades = `
    <h3 id="smith-upgrades">Fortalecimento e evolução</h3>
    ${strengtheningView(profile, item, smith)}
    <div class="detail-actions">
      <button class="small-button" data-action="relic-grade" ${item.grade >= grade.max ? 'disabled' : ''}>Evoluir grau · ${grade.curseCore} núcleo + ${firstGrade ? grade.firstIchor : grade.laterAwakening} ${firstGrade ? 'icor' : 'despertar'}</button>
    </div>
    ${smithMigration(profile, item, smith)}
    ${smithUpgrades(profile, item, smith)}
    <h3>Gemas de Selamento · ${item.pins.length}/${pinSlots}</h3>
    <div class="detail-actions">
      ${item.pins.map((pin, index) => `<button class="small-button" data-action="pin-remove" data-value="${index}">Remover ${stock[pin].name}</button>`).join('')}
      ${item.pins.length < pinSlots ? selectedPins.map((pin) => `<button class="small-button" data-action="pin-place" data-value="${pin}">Encaixar ${stock[pin].name}</button>`).join('') : ''}
    </div>
    ${smithDismantle(profile, item, smith)}`
  const powerDelta = blocked ? undefined : equipPowerChange(profile, item)
  return `<section class="panel detail-panel" aria-labelledby="relic-details">
    <div class="eyebrow">${rarityLabel(spec.rarity)} · GRAU ${item.grade} · REFINO +${item.refine}</div>
    <h2 id="relic-details" class="relic-heading">${itemIcon(spec.icon)}${spec.name}</h2>
    ${workbench ? upgrades : ''}
    <p>${spec.tier.label} · ${relicCategories[spec.category]} · Nível requerido ${spec.requiredLevel} · ${spec.slots.map((id) => gearSlots[id]).join(' / ')}</p>
    <dl class="building-effects">
      <div><dt>Classes</dt><dd>${spec.classes.map((id) => classes[id].name).join(', ')}</dd></div>
      <div><dt>Origem</dt><dd>${sourceName}</dd></div>
      <div><dt>Conjunto</dt><dd>${item.setMark ? equipmentSets[item.setMark].name :
        `${relicSets[spec.setId]} · +${percent.format(resonance.amount)} ${equipmentRateNames[resonance.rate]}<br><small>${active ? 'Ressonância ativa' : 'Equipe duas peças diferentes do conjunto, uma lendária ou superior.'}</small>`}</dd></div>
      <div><dt>Vinculação</dt><dd>${binding}</dd></div>
      <div><dt>Valor de venda</dt><dd>${sale.price ? `${sale.price} Créditos` : 'Somente desmonte'}</dd></div>
      ${recipe ? `<div><dt>Receita da Forja</dt><dd>${ingredients.join(' · ')}</dd></div>` : ''}
    </dl>
    <div class="comparison">
      <div><small>Selecionada</small><b>${spec.name}</b><span>${bonusText(item)}</span></div>
      <div><small>${gearSlots[slot]}</small><b>${current ? relicSpec(current.id).name : 'Slot vazio'}</b><span>${current ? bonusText(current) : 'Sem bônus'}</span></div>
    </div>
    ${powerDelta !== undefined ? `<p class="power-delta ${powerDelta > 0 ? 'gain' : powerDelta < 0 ? 'loss' : ''}">${powerDelta > 0 ? '+' : ''}${integer.format(powerDelta)} Poder ao equipar</p>` : ''}
    <p class="relic-delta">${deltas.length ? deltas.map(({ name, amount, text }) => `<span class="${amount > 0 ? 'gain' : 'loss'}">${amount > 0 ? '+' : ''}${text} ${name}</span>`).join('') : 'Atributos equivalentes.'}</p>
    ${next.affinity ? `<p>Efeito de Jura: reduz o custo de Vida em ${next.affinity}.</p>` : ''}
    <div class="detail-actions">
      ${spec.slots.map((id) => `<button class="small-button" data-action="equip-slot" data-value="${id}" ${blocked || relicary.slots[id] === item.key ? 'disabled' : ''}>Equipar · ${gearSlots[id]}</button>`).join('')}
      ${spec.slots.filter((id) => relicary.slots[id] === item.key).map((id) =>
        `<button class="small-button" data-action="unequip-slot" data-value="${id}" ${profile.pending ? 'disabled' : ''}>Desequipar · ${gearSlots[id]}</button>`).join('')}
      ${spec.troop ? profile.recruits.map(({ id, level }) => `<button class="small-button" data-action="equip-slot" data-value="${id}" ${reserveBlock || equipmentBlock(item, { owner: id, level }) || relicary.troopGear[id] === item.key ? 'disabled' : ''}>Equipar · ${troops[id].name}</button>`).join('') : ''}
      <button class="small-button" data-action="relic-lock" aria-pressed="${item.locked}">${item.locked ? 'Desbloquear' : 'Bloquear'}</button>
      <button class="small-button" data-action="relic-ask-sale" data-value="${safe(item.key)}" ${sale.restriction ? 'disabled' : ''}>Vender relíquia</button>
    </div>
    ${sale.price && sale.restriction && !item.locked && !equipped(relicary, item.key) ? `<p>${sale.restriction}</p>` : ''}
    ${smith.sale === item.key ? `<div class="upgrade-box"><p>Vender ${spec.name} por ${sale.price} Créditos?${sale.gems ? ` ${sale.gems} gema(s) voltarão à Bolsa.` : ''}</p>
      <div class="detail-actions"><button class="small-button" data-action="relic-sell" data-value="${sale.price}" ${sale.restriction ? 'disabled' : ''}>Confirmar venda</button>
      <button class="small-button" data-action="relic-cancel-sale">Cancelar</button></div></div>` : ''}
    ${blocked ? `<p>${blocked}</p>` : ''}
    ${setMarkView(profile, item, smith.setMark === item.key)}
    ${item.edition && rarity.attunement ? `<h3>Sintonia</h3><div class="detail-actions">
      ${equipmentRateKeys.map((rate) => `<button class="small-button" data-action="relic-attune" data-value="${rate}" aria-pressed="${item.edition?.attunement === rate}">${equipmentRateNames[rate]} · +${percent.format(balance.equipment.attunementBonuses[rate])}</button>`).join('')}
    </div>` : ''}
    ${workbench ? '' : upgrades}
  </section>`
}

function selectedDetail(profile: Profile, item: Relic | undefined, id: StockId | undefined, smith: RelicSmithViewState): string {
  if (!id) return item ? relicDetail(profile, item, smith) : ''
  const { icon, name, category } = materialSpec(id)
  const material = familyMaterial(id)
  return `<section class="panel detail-panel" aria-labelledby="relic-details"><h2 id="relic-details" class="relic-heading">${itemIcon(icon)}${name}</h2>
    <p>${category} · ${integer.format(profile.relicary.stock[id] ?? 0)} no Relicário</p>
    ${material ? `${materialInfo(material)}<button class="small-button" data-action="material-inspect" data-value="${material.id}">Abrir na Oficina</button>` : ''}
  </section>`
}

function bagQuickView(profile: Profile, key: string): string {
  if (!key) return ''
  const preview = itemPreview(profile, key, true)
  if (!preview) return ''
  const item = profile.relicary.relics.find((entry) => entry.key === key)
  const canEquip = item && !reserveEquipBlock(profile.relicary, key) && !equipmentBlock(item, heroGearWearer(profile.hero))
    && !equipped(profile.relicary, key)
  return `<div class="bag-preview-card">${preview}</div>
    <div class="detail-actions">
      ${canEquip ? `<button class="button primary" data-action="bag-equip" data-value="${safe(key)}">Equipar</button>` : ''}
      <button class="small-button" data-action="bag-details">Ver ficha</button>
      <button class="small-button" data-action="bag-dismiss">Fechar</button>
    </div>`
}

export function paintRelicSelection(view: HTMLElement, profile: Profile, key: string, smith: RelicSmithViewState = {}, quick = ''): void {
  const item = profile.relicary.relics.find((entry) => entry.key === key)
  view.querySelector<HTMLElement>('[data-relic-detail]')!.innerHTML = selectedDetail(profile, item, stockKey(key), smith)
  for (const cell of view.querySelectorAll<HTMLButtonElement>('.inventory-cell[data-value]')) {
    cell.setAttribute('aria-pressed', String(cell.dataset.value === key))
  }
  const pane = view.querySelector<HTMLElement>('[data-bag-quick]')!
  pane.innerHTML = bagQuickView(profile, quick)
  pane.hidden = !pane.innerHTML
  const forge = view.querySelector<HTMLButtonElement>('[data-action="relic-forge"]')!
  forge.disabled = !item
  view.querySelector<HTMLElement>('.form-error')!.textContent = ''
}

function systems(profile: Profile): string {
  const { relicary, hero } = profile
  const lineage = glyphFamily(relicary)
  return `<section class="panel detail-panel">
    <h2>Matriz de Essência</h2>
    <p>${relicary.glyphs.length}/3 Glifos · ${lineage === 'pest' ? '+10 recurso inicial' : lineage === 'void' ? 'Efeitos negativos duram +1 rodada' : 'Três Glifos da mesma família ativam um bônus.'}</p>
    ${(['glyph-pest', 'glyph-void'] as GlyphId[]).map((id) => {
      const installed = relicary.glyphs.filter((entry) => entry === id).length
      const supply = relicary.stock[id] ?? 0
      return `<div class="management-row"><div><strong>${materialSpec(id).name}</strong><span>${installed}/${supply} instalados</span></div>
        <div class="detail-actions"><button class="small-button" data-action="glyph-place" data-value="${id}" ${installed >= supply || relicary.glyphs.length === 3 ? 'disabled' : ''}>Instalar</button>
        <button class="small-button" data-action="glyph-remove" data-value="${id}" ${installed === 0 ? 'disabled' : ''}>Remover</button></div></div>`
    }).join('')}
    <h3>Linhagens Amaldiçoadas</h3>
    <div class="detail-actions">${(['pest', 'void'] as Lineage[]).map((id) => `<button class="small-button" data-action="lineage" data-value="${id}" aria-pressed="${relicary.lineage === id}" ${relicary.lineage === id ? 'disabled' : ''}>${relicary.unlockedLineages.includes(id) ? 'Ativar' : 'Forjar'} ${id === 'pest' ? `Peste · +${balance.character.lineage.pestPower} Ataque` : `Vazio · +${balance.character.lineage.voidResistance} Resistência`}</button>`).join('')}</div>
    <p>Forjar custa 1 núcleo da linhagem e 1 Núcleo de Maldição.</p>
  </section>
  <section class="panel detail-panel"><h2>Maestria</h2>
    ${skillsByClass[hero.classId].map((skill) => {
      const mastery = relicary.mastery[skill.id]
      const level = mastery?.level ?? 1
      return `<div class="mastery-row">
        <div class="management-row"><div><strong>${skill.name}</strong><span>Nível ${level}/${enhancement.mastery.maxRank}</span></div>
        <button class="small-button" data-action="mastery-train" data-value="${skill.id}" ${level >= enhancement.mastery.maxRank ? 'disabled' : ''}>Treinar · ${level * enhancement.mastery.ashPerCurrentRank} cinzas</button></div>
        ${([5, 10] as const).filter((rank) => level >= rank).map((rank) => `<div class="detail-actions"><small>Nível ${rank}</small>${Object.entries(masteryPaths).map(([path, label]) => `<button class="small-button" data-action="mastery-choose" data-value="${skill.id}:${rank}:${path}" aria-pressed="${mastery?.[rank] === path}">${label}</button>`).join('')}</div>`).join('')}
      </div>`
    }).join('')}
  </section>`
}

export function relicaryView(profile: Profile, state: { chosen: string; quick?: string; filter: RelicFilter; bulk: boolean; smith?: RelicSmithViewState }, error: string, fromSky = false): string {
  const { relicary, hero } = profile
  const wearer = heroGearWearer(hero)
  const attr = attributesFor(profile)
  const { filter, chosen, bulk } = state
  const { used, reserved } = relicSpace(relicary)
  const inReserve = filter === 'Reserva'
  const showRelics = inReserve || filter === 'Tudo' || filter === 'Relíquias'
  const shownRelics = showRelics ? (inReserve ? relicary.relics.slice(used) : relicary.relics.slice(0, used)) : []
  const supplies = stockContents(relicary).filter(({ id }) => filter === 'Tudo' || materialSpec(id).category === filter)
  const entry = relicSelection(profile, chosen, filter)
  const stockItem = stockKey(chosen)
  const strength = combatPowerFor(profile, attr)
  const activeSets = activeGearSets(relicary, wearer)
  const eligible = dismantleSelection(relicary)
  return `<section class="view-width base-screen relicary-window" aria-labelledby="relic-title">
    <header class="relicary-header">
      <button class="back" data-action="${fromSky ? 'sky' : 'camp'}">← &nbsp; ${fromSky ? 'Reino dos Céus' : baseName}</button>
      <div class="base-head"><h1 id="relic-title">Relicário</h1><span class="resource-chip" data-relic-capacity>${used}/${relicary.capacity} espaços de relíquia · ${profile.gold} créditos</span></div>
    </header>
    <p class="form-error" role="status">${safe(error)}</p>
    ${firstForgeBagGuide(profile)}
    ${gearGoalView(profile)}
    <div class="relic-layout">
      <section class="panel relic-character" aria-label="Equipamentos do herói">
        ${styledHero(profile)}
        <div><h2>${safe(hero.name)}</h2><p>Índice de Calamidade <b data-relicary-power="${strength}">${integer.format(strength)}</b></p><p>Estabilidade de Mácula <b>${attr.affinity}</b></p>${activeSets.length ? `<p>Ressonância ativa · ${activeSets.map((id) => relicSets[id]).join(' · ')}</p>` : ''}</div>
        <div class="detail-actions style-nav"><button class="small-button" data-action="wardrobe" data-value="mantle">Traje de Clã</button><button class="small-button" data-action="wardrobe" data-value="aura">Manifestação</button></div>
        <div class="hero-slot-list">${slots.map((id) => {
          const item = relicary.relics.find((entry) => entry.key === relicary.slots[id])
          const spec = item && relicSpec(item.id)
          return `<div><strong>${gearSlots[id]}</strong>${item && spec ? `<button class="small-button relic-slot-item" data-action="relic-select" data-value="${item.key}">${itemIcon(spec.icon)}${spec.name}</button>` : '<span>Vazio</span>'}</div>`
        }).join('')}</div>
        ${equipmentSetsView(profile)}
      </section>
      <section class="panel detail-panel vault-grid">
        <div class="inventory-filters" aria-label="Filtros do Relicário">${filters.map((id) => `<button class="small-button" data-action="relic-filter" data-value="${id}" aria-pressed="${id === filter}">${id}${id === 'Reserva' ? ` (${reserved})` : ''}</button>`).join('')}</div>
        ${showRelics ? `<section class="inventory-section" aria-label="${inReserve ? 'Relíquias na reserva' : 'Relíquias na Bolsa'}">
        <div class="inventory-grid">
          ${shownRelics.map((item) => {
            const spec = relicSpec(item.id)
            const worn = equipped(relicary, item.key)
            const blocked = equipmentBlock(item, wearer)
            const better = !inReserve && !worn && !blocked && !item.locked
              && equipPowerChange(profile, item, strength) > 0
            const status = worn ? (item.locked ? 'Equipada · Bloqueada' : 'Equipada')
              : item.locked ? 'Bloqueada' : inReserve ? 'Na reserva' : blocked ?? (better ? '<em>↑ Melhora</em>' : '')
            const rarity = rarityFor(item)
            return `<button class="inventory-cell relic-cell" style="--cell-tone:${balance.equipment.rarities[rarity].color}" data-action="relic-select" data-value="${safe(item.key)}" aria-pressed="${entry?.key === item.key && !stockItem}">
              <span class="inventory-art">${itemIcon(spec.icon)}${item.refine ? `<span class="cell-count">+${item.refine}</span>` : ''}</span><b>${spec.name}</b>
              <small>${rarityLabel(rarity)}</small>${status ? `<small>${status}</small>` : ''}</button>`
          }).join('')}
        </div>
        ${inReserve && reserved ? '<p>Ao liberar ou expandir espaços, as peças entram na Bolsa por ordem de chegada.</p>' : ''}
        ${!shownRelics.length ? `<p>${inReserve ? 'Nenhuma relíquia na reserva.' : 'Nenhuma relíquia na Bolsa.'}</p>` : ''}
        </section>` : ''}
        ${supplies.length ? `<section class="inventory-section" aria-labelledby="inventory-stock-title">
          <h3 id="inventory-stock-title">Suprimentos</h3>
          <div class="inventory-grid">${supplies.map(({ id, amount }) => {
            const { icon, name } = materialSpec(id)
            const rarity = familyMaterial(id)?.rarity
            return `<button class="inventory-cell" ${rarity ? `style="--cell-tone:${balance.equipment.rarities[rarity].color}"` : ''} data-action="relic-select" data-value="stock:${id}" aria-pressed="${stockItem === id}">
              <span class="inventory-art">${itemIcon(icon)}<span class="cell-count">×${integer.format(amount)}</span></span><b>${name}</b></button>`
          }).join('')}</div>
        </section>` : !showRelics ? '<p>Nenhum item nesta categoria.</p>' : ''}
        <div class="detail-actions inventory-footer">
          <button class="small-button" data-action="relic-organize">Organizar</button>
          <button class="small-button" data-action="relic-bulk">Expurgar / Desmontar em Massa</button>
          <button class="small-button" data-action="relic-forge" ${!entry || stockItem ? 'disabled' : ''}>${inReserve ? 'Ver peça selecionada' : 'Melhorar peça selecionada'}</button>
          <button class="small-button" data-action="forge-recipes">Ferreiro e receitas</button>
          <button class="small-button" data-action="material-catalog">Oficina de Materiais</button>
          <button class="small-button" data-action="relic-expand" ${relicary.capacity >= inventory.maxCapacity ? 'disabled' : ''}>Expandir Espaço · ${inventory.expansionCredits} créditos</button>
        </div>
        ${bulk ? `<div class="bulk-confirm"><strong>Prévia do desmonte</strong>
          <p>${eligible.length ? eligible.map((item) => relicSpec(item.id).name).join(', ') : 'Nenhuma relíquia comum ou incomum elegível.'}</p>
          ${eligible.length ? `<p>Receberá ${dismantleYield(eligible)}.</p>` : ''}
          <button class="small-button" data-action="relic-dismantle" ${eligible.length ? '' : 'disabled'}>Confirmar desmonte</button>
          <button class="small-button" data-action="relic-bulk">Cancelar</button></div>` : ''}
      </section>
    </div>
    <aside class="panel bag-quick" data-bag-quick aria-label="Ficha rápida do item" ${state.quick ? '' : 'hidden'}>${bagQuickView(profile, state.quick ?? '')}</aside>
    <div data-relic-detail>${selectedDetail(profile, entry, stockItem, state.smith ?? {})}</div>
    <div class="base-tools">${systems(profile)}</div>
  </section>`
}
