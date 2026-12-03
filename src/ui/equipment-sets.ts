import { balance } from '../content/balance'
import { equipmentSetIds, equipmentSets, setThresholds, type EquipmentSetId, type SetEffectId } from '../content/equipment-sets'
import { isEquipmentRate } from '../content/rarities'
import { equipmentRateNames } from '../content/relics'
import { levelFor, heroGearWearer, type Profile } from '../domain/profile'
import { equipmentSetProgress, setStatAmount, type Relic } from '../domain/relicary'

const rules = balance.equipment.collections
const percent = new Intl.NumberFormat('pt-BR', { style: 'percent', maximumFractionDigits: 1 })
const statLabels = { hp: 'Vida', power: 'Ataque', defense: 'Defesa', precision: 'Precisão', resistance: 'Resistência' }
const describeEffect: Record<SetEffectId, (amount: number) => string> = {
  paidDamage: (value) => `+${percent.format(value)} de dano direto com habilidades que gastam recurso`,
  executeDamage: (value) => `Execução Rubra · +${percent.format(value)} de dano direto contra alvos com até ${percent.format(rules.executeAt)} de Vida`,
  openingShield: (value) => `Começa o combate com escudo de ${percent.format(value)} da Vida máxima por ${rules.shieldRounds} rodadas`,
  criticalGuard: (value) => `Última Vigília · +${percent.format(value)} de redução de dano com até ${percent.format(rules.guardAt)} de Vida`,
  criticalDamage: (value) => `+${percent.format(value)} de potência nos acertos críticos`,
  criticalEnergy: (value) => `Instinto de Caça · um acerto crítico recupera ${value} de recurso, uma vez por ação`,
  debuffRounds: (value) => `Marca, Fraqueza e Queimadura duram mais ${value} rodada`,
  oathDamage: (value) => `Juramento Profano · +${percent.format(value)} de dano direto ao usar Jura Profana`,
  supportPower: (value) => `+${percent.format(value)} de potência em curas e escudos`,
  allyHeal: (value) => `Laço Vital · a cada rodada cura ${percent.format(value)} da Vida máxima do outro aliado mais ferido`,
  openingEnergy: (value) => `Começa o combate com +${value} de recurso`,
  roundEnergy: (value) => `Pulso Constante · recupera +${value} de recurso a cada nova rodada`,
  basicDamage: (value) => `Ritmo Duplo · +${percent.format(value)} de dano direto em habilidades gratuitas`,
}

export function setMilestones(id: EquipmentSetId, pieces: number, level: number): string {
  const { two, four, six, eight } = rules.sets[id]
  const describeStats = (stats: typeof two) => stats.map(({ stat, amount }) =>
    isEquipmentRate(stat) ? `+${percent.format(amount)} ${equipmentRateNames[stat]}`
      : `+${setStatAmount(stat, amount, level)} ${statLabels[stat]}`).join(' · ')
  const bonuses = [describeStats(two), describeStats(four), ...[six, eight].map((effects) => effects.map(({ effect, amount }) => describeEffect[effect](amount)).join(' · '))]
  return `<ul class="set-milestones">${setThresholds.map((threshold, i) => `<li><b>${threshold} peças</b> · ${bonuses[i]}
    <small>${pieces >= threshold ? 'Ativo' : `Faltam ${threshold - pieces}`}</small></li>`).join('')}</ul>`
}

export function equipmentSetsView(profile: Profile): string {
  const wearer = heroGearWearer(profile.hero)
  const counts = equipmentSetProgress(profile.relicary, wearer)
  return `<details class="loot-details set-panel">
    <summary>${counts.size ? `Conjuntos · ${[...counts].map(([id, pieces]) => `${equipmentSets[id].name} ${pieces}/8`).join(' · ')}` : 'Conjuntos de equipamentos'}</summary>
    <p>Marque peças na base com um sigilo e equipe-as para ativar os bônus. Você pode combinar estilos em slots diferentes.</p>
    ${equipmentSetIds.map((id) => {
      const pieces = counts.get(id) ?? 0
      return `<details class="loot-details" ${pieces ? 'open' : ''}><summary>${equipmentSets[id].name} · ${equipmentSets[id].style} · ${pieces}/8</summary>
        ${setMilestones(id, pieces, wearer.level)}</details>`
    }).join('')}
  </details>`
}

export function setMarkView(profile: Profile, item: Relic, open: boolean): string {
  const blocked = item.locked || profile.pending || !profile.completed.includes('ruins')
  const counts = equipmentSetProgress(profile.relicary, heroGearWearer(profile.hero))
  return `<details class="loot-details set-panel" ${open ? 'open' : ''}><summary>Sigilo de conjunto</summary>
    <p>Escolha um sigilo para esta peça. As trocas são gratuitas na base após a primeira missão.</p>
    <div class="detail-actions">
      <button class="small-button" data-action="relic-set-mark" data-value="original" aria-pressed="${!item.setMark}" ${blocked ? 'disabled' : ''}>Conjunto original</button>
      ${equipmentSetIds.map((id) => `<button class="small-button" data-action="relic-set-mark" data-value="${id}"
        aria-pressed="${item.setMark === id}" ${blocked ? 'disabled' : ''}>${equipmentSets[id].name} · ${equipmentSets[id].style}</button>`).join('')}
    </div>
    ${item.setMark ? setMilestones(item.setMark, counts.get(item.setMark) ?? 0, levelFor(profile.hero.xp)) : ''}
  </details>`
}
