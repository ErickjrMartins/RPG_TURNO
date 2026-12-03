import { balance } from '../content/balance'
import { baseName } from '../content/city'
import { encounters, skillsByClass, troops } from '../content/adventure'
import { classes } from '../content/classes'
import { zones } from '../content/campaign'
import { equipmentTier, equipmentTiers, tierChallengeZone } from '../content/equipment-tiers'
import { familyMaterial } from '../content/materials'
import { assetUrl } from '../assets'
import { styledHero } from './events'
import { equipmentRateKeys, equipmentRateNames, gearSlots, masteryPaths, materialSpec, pins, relicCategories, relicSetBonuses, relicSets, relicSpec, recruitsRelics, stock, type GearSlot, type GlyphId, type Lineage, type PinId, type RelicId, type StockId } from '../content/relics'
import { combatPowerFor } from '../domain/combat-power'
import { craftingDetails } from '../domain/crafting'
import { equipmentBlock, equipmentDetails, rarityFor } from '../domain/equipment-scaling'
import { attributesFor, heroGearWearer, type Profile } from '../domain/profile'
import { activeGearSets, dismantleSelection, equipped, glyphFamily, isStock, quickEquipSlot, refinementCost, relicBonuses, stockPiles, type Relic } from '../domain/relicary'
import { safe } from './html'
import { rarityLabel } from './rarity'
import { materialInfo, materialWorkshop, type MaterialWorkshopState } from './materials'

export const filters = ['Tudo', 'Relíquias', 'Selos & Núcleos', 'Materiais', 'Consumíveis / Baús'] as const
export type RelicFilter = typeof filters[number]
const stats = { hp: 'Vida', power: 'Ataque', defense: 'Defesa', precision: 'Precisão', resistance: 'Resistência', affinity: 'Afinidade' } as const
const slots = Object.keys(gearSlots) as GearSlot[]
const enhancement = balance.enhancement
const inventory = balance.economy.inventory
const keys = Object.keys(stats) as (keyof typeof stats)[]
const percent = new Intl.NumberFormat('pt-BR', { style: 'percent', maximumFractionDigits: 2 })

function bonusText(item: Relic): string {
  const bonus = relicBonuses(item)
  return [
    ...keys.filter((key) => bonus[key]).map((key) => `+${bonus[key]} ${stats[key]}`),
    ...equipmentRateKeys.filter((key) => bonus[key]).map((key) => `+${percent.format(bonus[key])} ${equipmentRateNames[key]}`),
  ].join(' · ')
}

function itemIcon(filename: string): string {
  return `<img class="relic-icon" src="${assetUrl(filename)}" alt="" width="48" height="48">`
}

function stockKey(key: string): StockId | undefined {
  const id = key.startsWith('stock:') ? key.slice(6) : undefined
  return isStock(id) ? id : undefined
}

export function itemPreview(profile: Profile, key: string): string {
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
  const blocked = equipmentBlock(item, heroGearWearer(profile.hero))
  const status = blocked ?? (equippedItem === key ? 'Equipada' : `Dois cliques · ${gearSlots[slot]}`)
  return `${itemIcon(icon)}<div><strong>${name}</strong><small>${rarityLabel(rarity)} · ${tier.label} · Nv. ${requiredLevel} · Grau ${item.grade} · Refino +${item.refine}</small><span>${bonusText(item)}</span><small>${status}</small></div>`
}

function detail(profile: Profile, item: Relic): string {
  const { relicary } = profile
  const spec = equipmentDetails(item)
  const slot = quickEquipSlot(relicary, item)
  const current = relicary.relics.find((entry) => entry.key === relicary.slots[slot])
  const previous = current && relicBonuses(current)
  const next = relicBonuses(item)
  const deltas = [
    ...keys.map((key) => {
      const amount = next[key] - (previous?.[key] ?? 0)
      return { name: stats[key], amount, text: String(amount) }
    }),
    ...equipmentRateKeys.map((key) => {
      const amount = next[key] - (previous?.[key] ?? 0)
      return { name: equipmentRateNames[key], amount, text: percent.format(amount) }
    }),
  ].filter(({ amount }) => amount)
  const refine = refinementCost(item.refine, relicary.stock)
  const refineIngredients = [`${refine.ash} cinzas`, refine.ichor ? `${refine.ichor} icor` : '', refine.stones ? `${refine.stones} pedra` : ''].filter(Boolean).join(' + ')
  const { grade } = enhancement
  const firstGrade = item.grade === grade.min
  const pinSlots = spec.gemSlots
  const wearer = heroGearWearer(profile.hero)
  const blocked = equipmentBlock(item, wearer)
  const rarity = balance.equipment.rarities[spec.rarity]
  const resonance = relicSetBonuses[spec.setId]!
  const active = activeGearSets(relicary, wearer).includes(spec.setId)
  const sourceName = spec.source === 'legacy' ? 'Acervo anterior' : spec.source === 'test' ? 'Painel de testes'
    : spec.source === 'craft' ? 'Forja de Selamento' : encounters[spec.source].name
  const binding = spec.boundTo ? (spec.boundTo === 'hero' ? 'Vinculada ao herói' : `Vinculada a ${troops[spec.boundTo].name}`)
    : spec.binding === 'on-equip' ? 'Vincula ao equipar' : 'Livre'
  const recipe = spec.recipe
  const ingredients = recipe ? (Object.keys(recipe.materials) as StockId[]).map((id) => `${recipe.materials[id]} ${materialSpec(id).name}`) : []
  if (recipe?.credits) ingredients.push(`${recipe.credits} créditos`)
  const selectedPins = (Object.keys(pins) as PinId[]).filter((id) => (relicary.stock[id] ?? 0) > 0)
  const transfers = relicary.relics.filter((entry) => !entry.refine && item.refine && !item.locked && entry.key !== item.key)
  return `<section class="panel detail-panel" aria-labelledby="relic-details">
    <div class="eyebrow">${rarityLabel(spec.rarity)} · GRAU ${item.grade} · REFINO +${item.refine}</div>
    <h2 id="relic-details" class="relic-heading">${itemIcon(spec.icon)}${spec.name}</h2>
    <p>${spec.tier.label} · ${relicCategories[spec.category]} · Nível requerido ${spec.requiredLevel} · ${spec.slots.map((id) => gearSlots[id]).join(' / ')}</p>
    <dl class="building-effects">
      <div><dt>Classes</dt><dd>${spec.classes.map((id) => classes[id].name).join(', ')}</dd></div>
      <div><dt>Origem</dt><dd>${sourceName}</dd></div>
      <div><dt>Conjunto</dt><dd>${relicSets[spec.setId]} · +${percent.format(resonance.amount)} ${equipmentRateNames[resonance.rate]}<br><small>${active ? 'Ressonância ativa' : 'Equipe duas peças diferentes do conjunto, uma lendária ou superior.'}</small></dd></div>
      <div><dt>Vinculação</dt><dd>${binding}</dd></div>
      <div><dt>Valor de venda</dt><dd>${spec.saleValue} créditos</dd></div>
      ${recipe ? `<div><dt>Receita da Forja</dt><dd>${ingredients.join(' · ')}</dd></div>` : ''}
    </dl>
    <div class="comparison">
      <div><small>Selecionada</small><b>${spec.name}</b><span>${bonusText(item)}</span></div>
      <div><small>${gearSlots[slot]}</small><b>${current ? relicSpec(current.id).name : 'Slot vazio'}</b><span>${current ? bonusText(current) : 'Sem bônus'}</span></div>
    </div>
    <p class="relic-delta">${deltas.length ? deltas.map(({ name, amount, text }) => `<span class="${amount > 0 ? 'gain' : 'loss'}">${amount > 0 ? '+' : ''}${text} ${name}</span>`).join('') : 'Atributos equivalentes.'}</p>
    ${next.affinity ? `<p>Efeito de Jura: reduz o custo de Vida em ${next.affinity}.</p>` : ''}
    <div class="detail-actions">
      ${spec.slots.map((id) => `<button class="small-button" data-action="equip-slot" data-value="${id}" ${blocked || relicary.slots[id] === item.key ? 'disabled' : ''}>Equipar · ${gearSlots[id]}</button>`).join('')}
      ${spec.troop ? profile.recruits.map(({ id, level }) => `<button class="small-button" data-action="equip-slot" data-value="${id}" ${equipmentBlock(item, { owner: id, level }) || relicary.troopGear[id] === item.key ? 'disabled' : ''}>Equipar · ${troops[id].name}</button>`).join('') : ''}
      <button class="small-button" data-action="relic-lock" aria-pressed="${item.locked}">${item.locked ? 'Desbloquear' : 'Bloquear'}</button>
    </div>
    ${blocked ? `<p>${blocked}</p>` : ''}
    ${item.edition && rarity.attunement ? `<h3>Sintonia</h3><div class="detail-actions">
      ${equipmentRateKeys.map((rate) => `<button class="small-button" data-action="relic-attune" data-value="${rate}" aria-pressed="${item.edition?.attunement === rate}">${equipmentRateNames[rate]} · +${percent.format(balance.equipment.attunementBonuses[rate])}</button>`).join('')}
    </div>` : ''}
    <h3>Forja e Enxerto</h3>
    <div class="detail-actions">
      <button class="small-button" data-action="relic-refine" ${item.refine >= enhancement.refine.maxRank ? 'disabled' : ''}>Refinar · ${refineIngredients}</button>
      <button class="small-button" data-action="relic-grade" ${item.grade >= grade.max ? 'disabled' : ''}>Promover · ${grade.curseCore} núcleo + ${firstGrade ? grade.firstIchor : grade.laterAwakening} ${firstGrade ? 'icor' : 'despertar'}</button>
      ${transfers.length ? `<label for="relic-transfer">Destino do refinamento</label><select id="relic-transfer">${transfers.map((entry) => `<option value="${entry.key}">${relicSpec(entry.id).name}</option>`).join('')}</select><button class="small-button" data-action="relic-transfer">Transferir · ${enhancement.transferGraft} Selo de Enxerto</button>` : ''}
    </div>
    <h3>Pregos de Selamento · ${item.pins.length}/${pinSlots}</h3>
    <div class="detail-actions">
      ${item.pins.map((pin, index) => `<button class="small-button" data-action="pin-remove" data-value="${index}">Remover ${stock[pin].name}</button>`).join('')}
      ${item.pins.length < pinSlots ? selectedPins.map((pin) => `<button class="small-button" data-action="pin-place" data-value="${pin}">Encaixar ${stock[pin].name}</button>`).join('') : ''}
    </div>
  </section>`
}

function selectedDetail(profile: Profile, item: Relic | undefined, id: StockId | undefined): string {
  if (!id) return item ? detail(profile, item) : ''
  const { icon, name, category } = materialSpec(id)
  const material = familyMaterial(id)
  return `<section class="panel detail-panel" aria-labelledby="relic-details"><h2 id="relic-details" class="relic-heading">${itemIcon(icon)}${name}</h2>
    <p>${category} · ${profile.relicary.stock[id] ?? 0} no Relicário</p>
    ${material ? `${materialInfo(material)}<button class="small-button" data-action="material-inspect" data-value="${material.id}">Abrir na Oficina</button>` : ''}
  </section>`
}

export function paintRelicSelection(view: HTMLElement, profile: Profile, key: string): void {
  const item = profile.relicary.relics.find((entry) => entry.key === key)
  view.querySelector<HTMLElement>('[data-relic-detail]')!.innerHTML = selectedDetail(profile, item, stockKey(key))
  for (const cell of view.querySelectorAll<HTMLButtonElement>('.inventory-cell[data-value]')) {
    cell.setAttribute('aria-pressed', String(cell.dataset.value === key))
  }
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

function forgeView(profile: Profile, id: number, crafted: string): string {
  const tier = equipmentTier(id) ?? equipmentTiers[0]!
  const models: RelicId[] = tier.id === 1 ? Object.keys(recruitsRelics) as (keyof typeof recruitsRelics)[] : [tier.weapon, tier.armor]
  const source = tier.id === 1 ? 'Campanha e expedições iniciais' : `${zones[tierChallengeZone].name} · Desafio ${tier.label}`
  return `<section class="panel detail-panel" aria-labelledby="tier-forge-title">
    <h2 id="tier-forge-title">Forja de Selamento</h2>
    <div class="inventory-filters" aria-label="Famílias de equipamentos">${equipmentTiers.map((entry) =>
      `<button class="small-button" data-action="forge-family" data-value="${entry.id}" aria-pressed="${entry.id === tier.id}">${entry.label}</button>`).join('')}</div>
    <p>Conteúdo de origem · ${source} · Níveis ${tier.minLevel}–${tier.maxLevel}</p>
    ${tier.id > 1 ? '<button class="small-button" data-action="tier-missions">Ver desafios da Torre</button>' : ''}
    <p role="status">${crafted ? safe(crafted) : ''}</p>
    <div class="chapter-grid">${models.map((model) => {
      const spec = relicSpec(model)
      const { recipe, level, materials, restriction } = craftingDetails(profile, model)
      const fragments = model === 'ash-mantle' ? craftingDetails(profile, model, 'fragments') : undefined
      const regional = craftingDetails(profile, model, 'regional')
      if (!recipe) return ''
      return `<article class="chapter">
        <h3 class="relic-heading">${itemIcon(spec.icon)}${spec.name}</h3>
        <p>${relicSets[spec.setId]} · Nível ${level}</p>
        <p>${materials.map(({ id, name, amount }) => `${name} ${profile.relicary.stock[id] ?? 0}/${amount}`).join(' · ')}</p>
        <div class="detail-actions"><button class="small-button" data-action="forge-craft" data-value="${model}" ${restriction ? 'disabled' : ''}>Fabricar por ${recipe.credits} créditos</button></div>
        ${restriction ? `<p>${restriction}</p>` : ''}
        ${regional.recipe ? `<details class="loot-details"><summary>Receita com materiais do tier</summary>
          <p>${regional.materials.map(({ id, name, amount }) => `${name} ${profile.relicary.stock[id] ?? 0}/${amount}`).join(' · ')}</p>
          <button class="small-button" data-action="forge-regional" data-value="${model}" ${regional.restriction ? 'disabled' : ''}>Fabricar com materiais · ${regional.recipe.credits} créditos</button>
          ${regional.restriction ? `<p>${regional.restriction}</p>` : ''}</details>` : ''}
        ${fragments ? `<details class="loot-details"><summary>Receita de fragmentos</summary>
          <p>${fragments.materials.map(({ id, name, amount }) => `${name} ${profile.relicary.stock[id] ?? 0}/${amount}`).join(' · ')}</p>
          <button class="small-button" data-action="forge-reassemble" data-value="${model}" ${fragments.restriction ? 'disabled' : ''}>Recompor manto</button>
          ${fragments.restriction ? `<p>${fragments.restriction}</p>` : ''}</details>` : ''}
      </article>`
    }).join('')}</div>
  </section>`
}

export function relicaryView(profile: Profile, state: { chosen: string; filter: RelicFilter; bulk: boolean; family: number; crafted: string; workshop?: MaterialWorkshopState }, error: string, fromSky = false): string {
  const { relicary, hero } = profile
  const wearer = heroGearWearer(hero)
  const attr = attributesFor(profile)
  const { filter, chosen, bulk } = state
  const piles = stockPiles(relicary)
  const used = relicary.relics.length + piles.length
  const storedRelics = relicary.relics.slice(0, relicary.capacity)
  const storedPiles = piles.slice(0, Math.max(0, relicary.capacity - storedRelics.length))
  const shownRelics = filter === 'Tudo' || filter === 'Relíquias' ? storedRelics : []
  const shownPiles = storedPiles.filter(({ id }) => filter === 'Tudo' || materialSpec(id).category === filter)
  const entry = relicary.relics.find((item) => item.key === chosen) ?? shownRelics[0]
  const stockItem = stockKey(chosen)
  const strength = combatPowerFor(attr)
  const activeSets = activeGearSets(relicary, wearer)
  const eligible = dismantleSelection(relicary)
  return `<section class="view-width base-screen" aria-labelledby="relic-title">
    <button class="back" data-action="${fromSky ? 'sky' : 'camp'}">← &nbsp; ${fromSky ? 'Reino dos Céus' : baseName}</button>
    <div class="base-head"><div><div class="eyebrow"><span></span> RELÍQUIAS PROFANAS</div><h1 id="relic-title">Relicário</h1></div><span class="resource-chip">${used}/${relicary.capacity} espaços · ${profile.gold} créditos</span></div>
    <p class="form-error" role="status">${safe(error)}</p>
    <div class="relic-layout">
      <section class="panel relic-character" aria-label="Equipamentos do herói">
        ${styledHero(profile)}
        <div><h2>${safe(hero.name)}</h2><p>Índice de Calamidade <b>${strength}</b></p><p>Estabilidade de Mácula <b>${attr.affinity}</b></p>${activeSets.length ? `<p>Ressonância ativa · ${activeSets.map((id) => relicSets[id]).join(' · ')}</p>` : ''}</div>
        <div class="detail-actions style-nav"><button class="small-button" data-action="wardrobe" data-value="mantle">Traje de Clã</button><button class="small-button" data-action="wardrobe" data-value="aura">Manifestação</button></div>
        <div class="hero-slot-list">${slots.map((id) => {
          const item = relicary.relics.find((entry) => entry.key === relicary.slots[id])
          const spec = item && relicSpec(item.id)
          return `<div><strong>${gearSlots[id]}</strong>${item && spec ? `<button class="small-button relic-slot-item" data-action="relic-select" data-value="${item.key}">${itemIcon(spec.icon)}${spec.name}</button>` : '<span>Vazio</span>'}</div>`
        }).join('')}</div>
      </section>
      <section class="panel detail-panel">
        <div class="inventory-filters" aria-label="Filtros do Relicário">${filters.map((id) => `<button class="small-button" data-action="relic-filter" data-value="${id}" aria-pressed="${id === filter}">${id}</button>`).join('')}</div>
        <div class="inventory-grid">
          ${shownRelics.map((item) => {
            const spec = relicSpec(item.id)
            const slot = quickEquipSlot(relicary, item)
            const wearing = relicary.relics.find((other) => other.key === relicary.slots[slot])
            const bonus = relicBonuses(item)
            const current = wearing && relicBonuses(wearing)
            const worn = equipped(relicary, item.key)
            const blocked = equipmentBlock(item, wearer)
            const better = !worn && (!current || combatPowerFor(bonus) > combatPowerFor(current))
            const status = item.locked ? 'Bloqueada' : worn ? 'Equipada' : blocked ?? (better ? '<em>↑ Melhora</em>' : '')
            return `<button class="inventory-cell relic-cell" data-action="relic-select" data-value="${item.key}" aria-pressed="${entry?.key === item.key && !stockItem}">${itemIcon(spec.icon)}<b>${spec.name}</b><small>T${spec.family ?? 1} · ${rarityLabel(rarityFor(item))}</small>${status ? `<small>${status}</small>` : ''}</button>`
          }).join('')}
          ${shownPiles.map(({ id, amount }) => `<button class="inventory-cell" data-action="relic-select" data-value="stock:${id}" aria-pressed="${stockItem === id}">${itemIcon(materialSpec(id).icon)}<b>${materialSpec(id).name}</b><small>×${amount}</small></button>`).join('')}
          ${filter === 'Tudo' ? '<span class="inventory-cell empty" aria-hidden="true"></span>'.repeat(Math.max(0, relicary.capacity - used)) : ''}
        </div>
        ${used > relicary.capacity ? `<p>${used - relicary.capacity} na reserva. Libere espaço ou expanda o Relicário.</p>` : ''}
        ${shownRelics.length + shownPiles.length === 0 && filter !== 'Tudo' ? '<p>Nenhum item nesta categoria.</p>' : ''}
        <div class="detail-actions inventory-footer">
          <button class="small-button" data-action="relic-organize">Organizar</button>
          <button class="small-button" data-action="relic-bulk">Expurgar / Desmontar em Massa</button>
          <button class="small-button" data-action="relic-forge" ${!entry || stockItem ? 'disabled' : ''}>Forja / Enxerto Rápido</button>
          <button class="small-button" data-action="forge-recipes">Receitas por tier</button>
          <button class="small-button" data-action="material-catalog">Oficina de Materiais</button>
          <button class="small-button" data-action="relic-expand" ${relicary.capacity >= inventory.maxCapacity ? 'disabled' : ''}>Expandir Espaço · ${inventory.expansionCredits} créditos</button>
        </div>
        ${bulk ? `<div class="bulk-confirm"><strong>Prévia do desmonte</strong>
          <p>${eligible.length ? eligible.map((item) => relicSpec(item.id).name).join(', ') : 'Nenhuma relíquia comum ou incomum elegível.'}</p>
          <p>Receberá ${eligible.length * 2} Cinzas e ${eligible.reduce((sum, item) => sum + item.pins.length, 0)} Pregos recuperados.</p>
          <button class="small-button" data-action="relic-dismantle" ${eligible.length ? '' : 'disabled'}>Confirmar desmonte</button>
          <button class="small-button" data-action="relic-bulk">Cancelar</button></div>` : ''}
      </section>
    </div>
    <div data-relic-detail>${selectedDetail(profile, entry, stockItem)}</div>
    ${forgeView(profile, state.family, state.crafted)}
    ${materialWorkshop(profile, state.workshop ?? { tier: 1, selected: '', message: '' })}
    <div class="base-tools">${systems(profile)}</div>
  </section>`
}
