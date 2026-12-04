import { bossMoves, bosses } from '../content/bosses'
import { enemyCategoryNames } from '../content/enemy-categories'
import { encounterBoss, encounterScale, startingEnemies } from '../domain/enemy-scaling'
import { safe } from './html'

const integer = new Intl.NumberFormat('pt-BR')
const percent = new Intl.NumberFormat('pt-BR', { style: 'percent', maximumFractionDigits: 1 })

export function enemyPreview(selection: Parameters<typeof encounterScale>[0]): string {
  const scale = encounterScale(selection)
  const boss = encounterBoss(scale)
  if (!boss) return ''
  const opponents = [...startingEnemies(scale).filter((entry) => entry.boss && entry.boss !== boss.boss), boss]
  return `<details class="loot-details enemy-preview">
    <summary>Nv. ${boss.level} · Poder recomendado ${integer.format(boss.recommendedPower ?? 0)}</summary>
    ${scale.dungeon ? `<p>Primeira onda · ${startingEnemies(scale).map(({ name, category, level }) =>
      `${safe(name)} (${enemyCategoryNames[category]}, Nv. ${level})`).join(' · ')}</p>` : ''}
    ${opponents.map((enemy) => {
      const id = enemy.boss!
      const data = bosses[id]
      const { hp, defense, power, resistance, damageReduction } = enemy.stats
      return `<p><strong>${enemyCategoryNames[enemy.category]} · ${safe(enemy.name)}</strong> · ${data.layers} camadas · Nv. ${enemy.level}${enemy !== boss ? ` · Poder recomendado ${integer.format(enemy.recommendedPower ?? 0)}` : ''}</p>
        <p>${integer.format(hp)} Vida · ${power} Ataque · ${defense} Defesa · ${resistance} Resistência · ${percent.format(damageReduction)} redução de dano</p>
        <ul>${data.phases.map((phase, i) => `<li>${safe(phase.name)} · ${safe(bossMoves[id][i]?.skill.name ?? 'Ataque básico')}</li>`).join('')}</ul>`
    }).join('')}
  </details>`
}
