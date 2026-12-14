import { balance } from '../content/balance'
import { encounters } from '../content/adventure'
import { zones, type ZoneId } from '../content/campaign'
import { dungeonDifficultyNames, isDungeonDifficulty } from '../content/dungeon-modes'
import { dungeonRoute } from '../content/dungeons'
import { lootCategories, lootCategory } from '../content/loot'
import { materialSpec, relicSpec, type StockId } from '../content/relics'
import { levelFor } from '../domain/experience'
import { firstForgeReward } from '../domain/first-forge'
import { battleLootTables, enemyGearOdds, gearOdds, gearStreak, stockOdds, type LootReceipt, type LootTable } from '../domain/loot'
import type { Profile } from '../domain/profile'
import { safe } from './html'
import { rarityLabel } from './rarity'

const formatChance = new Intl.NumberFormat('pt-BR', { style: 'percent', maximumFractionDigits: 4 })
const formatAmount = new Intl.NumberFormat('pt-BR')

export function tableOdds(tables: readonly LootTable[], heroLevel: number): string {
  const eligible = stockOdds(tables, heroLevel)
  if (!eligible.length) return ''
  return `<ul>${eligible.map(({ item, min, max, chance, source, category }) =>
    `<li>${materialSpec(item).name} · ${min === max ? min : `${min}–${max}`} · ${formatChance.format(chance)}
      <small>${category} · ${source}</small></li>`).join('')}</ul>`
}

export function expeditionLootOdds(profile: Profile, id: ZoneId, challenge: boolean, tier?: number): string {
  const heroLevel = levelFor(profile.hero.xp)
  const first = !profile.campaign.zones[id]?.clears
  const spec = zones[id]
  const misses = profile.loot?.misses[gearStreak(id, challenge, tier)] ?? 0
  const gear = gearOdds(id, heroLevel, challenge, tier, misses)
  const tables = battleLootTables({ encounter: id, challenge: challenge ? true : undefined, tier })
  const enemyGear = enemyGearOdds(tables, heroLevel)
  const { pityAfter } = balance.loot.equipment
  const coreChance = Math.min(1, spec.rate + (challenge ? balance.loot.challengeBonus : 0))
  const voidChance = coreChance * balance.loot.voidShare
  const amounts = (Object.entries(spec.loot) as [StockId, number][]).map(([item, amount]) => `${amount} ${materialSpec(item).name}`)
  const marks = spec.marks * (challenge ? balance.loot.challengeMarksMultiplier : 1)
  const signature = balance.crafting.signature
  const project = tier === signature.tier && !profile.relicary.stock[signature.blueprint] ? materialSpec(signature.blueprint).name : undefined
  return `<details class="loot-details"><summary>Recompensas e chances</summary>
    <p>Garantidos · até ${encounters[id].reward.gold} créditos, XP por nível, ${marks} Marcas de Expurgo · ${amounts.join(' · ')}</p>
    ${project ? `<p>Projeto garantido ao vencer · ${project}</p>` : ''}
    <p>Núcleo da Peste ${formatChance.format(coreChance - voidChance)} · Núcleo do Vazio ${formatChance.format(voidChance)}</p>
    ${first ? `<p>Primeira conclusão · 100% de ${relicSpec(spec.relic).name} (${relicSpec(spec.relic).rarity}).</p>` :
      `<p>Equipamento · ${formatChance.format(gear.chance)} nesta tentativa${gear.protectedDrop ? ' (proteção ativa)' : ''}</p>
        ${gear.baseChance > 0 && pityAfter > 0 ? `<p>Chance base ${formatChance.format(gear.baseChance)} · Proteção após ${pityAfter - 1} vitórias seguidas sem peça · ${Math.min(misses, pityAfter - 1)}/${pityAfter - 1}</p>` : ''}
        ${gear.chance > 0 ? `<p>Se cair uma peça</p><ul>${gear.rarities.map(({ rarity, probability }) =>
          `<li>${rarityLabel(rarity)} · ${formatChance.format(probability)}</li>`).join('')}</ul>` : ''}`}
    ${enemyGear.length ? `<details class="loot-details"><summary>Equipamentos por inimigo</summary><ul>
      ${enemyGear.map(({ label, chance, rarities }) => `<li>${label} · ${formatChance.format(chance)}<small>Se cair uma peça · ${rarities.map(({ rarity, probability }) => `${rarity} ${formatChance.format(probability)}`).join(' · ')}</small></li>`).join('')}
    </ul></details>` : ''}
    ${tableOdds(tables, heroLevel)}
  </details>`
}

function sourceLabel(source: string): string {
  if (source === firstForgeReward) return 'Primeira melhoria · Posto da Quarentena'
  const [scope, id, detail] = source.split(':')
  if (scope === 'material' && detail && Object.hasOwn(zones, detail)) {
    const labels = { region: 'Região', boss: 'Chefe', elite: 'Elite', challenge: 'Desafio' } as const
    return `${zones[detail as ZoneId].name} · ${labels[id as keyof typeof labels] ?? 'Material'}`
  }
  if (scope === 'event') return id === 'login' ? 'Login diário' : 'Evento de expedição'
  if (scope === 'difficulty') return id === 'challenge' ? 'Romper Selo' : 'Normal'
  if (scope === 'tier') return `Família T${id}`
  if (scope === 'region') return 'Região'
  if (scope === 'enemy') return `Inimigo ${Number(detail) + 1}`
  if (scope === 'dungeon' && isDungeonDifficulty(detail)) {
    const route = dungeonRoute(Number(id))
    if (route) return `${route.name} · ${dungeonDifficultyNames[detail]}`
  }
  if (id && Object.hasOwn(encounters, id)) return encounters[id as keyof typeof encounters].name
  return source
}

export function lootReceipt(receipt: LootReceipt): string {
  return `<p>Registro ${safe(receipt.id)} · Balanceamento ${safe(receipt.revision)}${receipt.protected ? ' · Proteção acionada' : ''}</p>
    <p>Nível ${receipt.context.heroLevel} · Semente ${receipt.context.seed}${receipt.context.tier ? ` · T${receipt.context.tier}` : ''}${receipt.context.challenge ? ' · Romper Selo' : ''}
      ${receipt.context.difficulty ? ` · ${dungeonDifficultyNames[receipt.context.difficulty]}` : ''}</p>
    <ul>${receipt.awards.map((award) => {
      const name = award.kind === 'stock' ? materialSpec(award.item).name
        : award.kind === 'equipment' ? `${relicSpec(award.item).name} · ${rarityLabel(award.rarity)}` : lootCategories[award.kind]
      const category = award.kind === 'stock' ? lootCategories[lootCategory(award.item)]
        : award.kind === 'equipment' ? lootCategories.equipment : ''
      return `<li>${formatAmount.format(award.amount)} ${name}<small>${category ? `${category} · ` : ''}${safe(sourceLabel(award.source))}</small></li>`
    }).join('')}</ul>`
}

export function lootHistory(profile: Profile): string {
  const history = profile.loot?.history ?? []
  return `<section class="panel detail-panel" aria-labelledby="loot-history-title">
    <h2 id="loot-history-title">Histórico de espólios</h2>
    ${history.length ? `<details class="loot-details"><summary>Ver ${history.length} registros recentes</summary>
      ${history.map((entry) => `<details class="loot-details"><summary>${safe(entry.id)} · ${new Date(entry.at).toLocaleString('pt-BR')}</summary>${lootReceipt(entry)}</details>`).join('')}
    </details>` : '<p>Os espólios de vitórias e de login diário aparecem aqui.</p>'}
  </section>`
}
