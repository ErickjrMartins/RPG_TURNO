import { materialSpec, relics, relicSpec, type RelicId } from '../content/relics'
import { lobbyMissions, lobbyModes } from '../game/lobby-activity'
import type { Profile } from '../domain/profile'
import type { AccountOverview } from '../persistence/account-campaign'
import type { CampaignOutcome } from '../server/progression-engine'
import { safe } from './html'

const minutes = (ms: number) => `${Math.round(ms / 60_000)} min`

function elapsed(ms: number | undefined): string {
  if (ms === undefined) return 'Pendente'
  const seconds = Math.round(ms / 1000)
  return seconds < 60 ? `${seconds} s` : `${Math.floor(seconds / 60)} min ${seconds % 60} s`
}

export function accountView(profile: Profile | null, overview: AccountOverview | undefined, error: string, notice: string, busy: boolean) {
  const { rewards, report } = overview ?? {}
  const milestones = report?.opening && ([
    ['Primeira ação na Estação', elapsed(report.opening.firstTurnMs)],
    ['Vitória na Estação Aurora', elapsed(report.opening.stationMs)],
    ['Broche equipado', elapsed(report.opening.equippedMs)],
    ['Primeira vitória no Bloqueio', elapsed(report.opening.gateMs)],
    ['Derrotas antes de vencer o Bloqueio', String(report.opening.gateDefeats)],
  ] as const)
  const owned = new Set(profile?.relicary.relics.map(({ id }) => id))
  const options = (Object.entries(relics) as [RelicId, typeof relics[RelicId]][]).filter(([id]) => !owned.has(id))
    .sort(([, a], [, b]) => a.name.localeCompare(b.name, 'pt-BR'))
  return `<section class="view-width creation" aria-labelledby="account-title">
    <div class="panel creator account-campaign">
      <button class="back" data-action="account-exit">← Menu principal</button>
      <h1 id="account-title">Campanha da conta</h1>
      <p class="form-error" role="alert">${safe(error)}</p>
      <p role="status">${safe(notice)}</p>
      ${busy ? '<p>Sincronizando com o servidor…</p>' : ''}
      ${profile ? `<p>${safe(profile.hero.name)} · Progresso salvo na conta</p>
        <button class="button primary" data-action="account-play" ${busy ? 'disabled' : ''}>${profile.pending ? 'Retomar combate' : 'Jogar'}</button>
        <h2>Recompensas cooperativas</h2>
        <p>Uma recompensa individual por chefe a cada dia (UTC). Entre no combate e faça pelo menos uma ação para receber.</p>
        ${rewards?.length ? `<ul class="account-rewards">${rewards.map(({ run, mission, difficulty }) => `<li>
          <span>${safe(lobbyMissions[mission].name)} · ${safe(lobbyModes[difficulty].name)}</span>
          <button class="small-button" data-action="account-claim" data-value="${safe(run)}" ${busy || profile.pending ? 'disabled' : ''}>Resgatar</button>
        </li>`).join('')}</ul>` : rewards ? '<p>Nenhuma recompensa pendente.</p>' : ''}
        ${profile.pending && rewards?.length ? '<p>Conclua o combate atual para resgatar.</p>' : ''}
        ${report ? `<h2>Ritmo da campanha</h2>
          <p>Últimos 30 dias, até 5 mil ações. O tempo conta intervalos de até 5 minutos entre ações aceitas pelo servidor.</p>
          <dl class="account-metrics">
            <div><dt>Tempo ativo estimado</dt><dd>${minutes(report.playedMs)}</dd></div>
            <div><dt>Créditos recebidos</dt><dd>${report.earned}</dd></div>
            <div><dt>Créditos gastos</dt><dd>${report.spent}</dd></div>
            <div><dt>Créditos além da Tesouraria</dt><dd>${report.treasuryLoss}</dd></div>
            <div><dt>Créditos além da cota diária</dt><dd>${report.dailyLoss}</dd></div>
            <div><dt>Vitórias na campanha</dt><dd>${report.wins}</dd></div>
          </dl>
          ${milestones ? `<h3>Primeira operação</h3>
            <p>Tempo ativo estimado desde a criação do personagem. Uma campanha retomada pode somar mais de uma sessão.</p>
            <dl class="account-metrics">${milestones.map(([label, value]) => `<div><dt>${safe(label)}</dt><dd>${safe(value)}</dd></div>`).join('')}</dl>
            <details class="loot-details">
              <summary>Resumo para compartilhar</summary>
              <textarea class="playtest-summary" readonly rows="7" aria-label="Resumo da primeira operação">${safe(
                ['Warjutsu · Primeira operação', ...milestones.map(([label, value]) => `${label} — ${value}`)].join('\n'))}</textarea>
            </details>` : ''}
          ${report.focus ? `<p>${safe(relicSpec(report.focus.item).name)} · ${report.focus.obtained ? 'Obtido em' : 'Em busca há'} ${minutes(report.focus.activeMs)} de jogo ativo.</p>` : ''}
          ${!profile.pending && options.length ? `<form id="account-track">
            <label for="account-item">Acompanhar a obtenção de um equipamento</label>
            <select id="account-item" name="item" required><option value="">Escolha uma peça</option>
              ${options.map(([id, { name }]) => `<option value="${safe(id)}">${safe(name)}</option>`).join('')}
            </select>
            <button class="small-button" ${busy ? 'disabled' : ''}>Acompanhar</button>
          </form>` : ''}` : ''}`
        : !busy && !error ? `<p>Crie um personagem para continuar em outros dispositivos com esta conta. A campanha local pode ser acessada pelo menu principal.</p>
          <button class="button primary" data-action="account-create">Criar personagem</button>` : ''}
    </div>
  </section>`
}

export function rewardNotice(outcome: CampaignOutcome): string {
  return ['Recompensa resgatada.', `${outcome.xp ?? 0} XP`,
    ...outcome.awards?.flatMap((award) => award.kind === 'stock' ? [`${award.amount} × ${materialSpec(award.item).name}`] : []) ?? []].join(' · ')
}
