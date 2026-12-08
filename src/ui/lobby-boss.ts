import { combatantArt } from '../assets'
import type { LobbyState } from '../game/lobby'
import { lobbyBoss, lobbyBossIntent, lobbyBossMoves, lobbyNestBoss, lobbyTechniques } from '../game/lobby-boss'
import { safe } from './html'

export function lobbyBossField(): string {
  return `<div data-lobby-boss-field hidden>
    <img class="lobby-boss-actor" alt="">
    <section class="lobby-boss-hud" aria-label="Chefe cooperativo">
      <img class="lobby-boss-portrait" alt="">
      <div><strong data-lobby-boss-name></strong>
        <meter data-lobby-boss-hp aria-label="Vida do chefe" min="0"></meter>
        <span data-lobby-boss-health></span></div>
    </section>
  </div>`
}

export function lobbyBossPanel(): string {
  return `<section class="lobby-boss-panel" data-lobby-boss-panel hidden aria-label="Combate do grupo">
    <p data-lobby-boss-round></p>
    <p data-lobby-boss-intent role="status"></p>
    <div class="lobby-boss-actions">
      ${Object.entries(lobbyBossMoves).map(([id, { name, shortcut, description }]) => `<button type="button" class="small-button"
        data-action="lobby-fight" data-value="${id}" title="${description}">${name} <kbd>${shortcut}</kbd></button>`).join('')}
    </div>
    <p data-lobby-boss-choice></p>
    <ul class="lobby-boss-party" data-lobby-boss-party aria-label="Vida do grupo na atividade"></ul>
    <p data-lobby-boss-last></p>
    <button type="button" class="small-button" data-action="lobby-claim" data-lobby-rewards hidden>Resgatar na conta</button>
  </section>`
}

function showText(node: Element, text: string): void {
  if (node.textContent !== text) node.textContent = text
}

export function paintLobbyBoss(view: HTMLElement, state: LobbyState): void {
  const field = view.querySelector<HTMLElement>('[data-lobby-boss-field]')!
  const panel = view.querySelector<HTMLElement>('[data-lobby-boss-panel]')
  const { phase, roundSeconds, run } = state.activity
  const boss = state.room ? run?.boss : undefined
  field.hidden = !boss
  if (panel) panel.hidden = !boss
  if (!boss || !panel) return
  const nest = boss.kind === 'nest'
  const label = nest ? lobbyNestBoss.name : lobbyBoss.name
  showText(field.querySelector('[data-lobby-boss-name]')!, label)
  const both = [
    ['.lobby-boss-actor', nest ? 'curse-rupture' : 'warden'],
    ['.lobby-boss-portrait', nest ? 'curse-rupture' : 'portrait-warden'],
  ] as const
  for (const [selector, art] of both) {
    const image = field.querySelector<HTMLImageElement>(selector)!
    const src = combatantArt(art)
    if (image.getAttribute('src') !== src) image.src = src
  }
  const { enraged, all, target } = lobbyBossIntent(boss)
  field.dataset.enraged = String(enraged)
  field.dataset.outcome = phase
  const health = field.querySelector<HTMLMeterElement>('[data-lobby-boss-hp]')!
  if (health.max !== boss.maxHp) health.max = boss.maxHp
  if (health.value !== boss.hp) health.value = boss.hp
  showText(field.querySelector('[data-lobby-boss-health]')!, `${boss.hp}/${boss.maxHp} · ${boss.shield ? 'Barreira erguida' : enraged ? 'Fase II' : 'Fase I'}`)

  const fighter = boss.party.find(({ id }) => id === state.self)
  const active = phase === 'active'
  panel.querySelector<HTMLElement>('.lobby-boss-actions')!.hidden = !active || !fighter?.hp
  const rewardButton = panel.querySelector<HTMLButtonElement>('[data-lobby-rewards]')!
  rewardButton.hidden = phase !== 'complete' || !fighter?.acted || !state.rewardParticipant
  rewardButton.dataset.value = run?.id ?? ''
  for (const button of panel.querySelectorAll<HTMLButtonElement>('[data-action="lobby-fight"]')) {
    const special = button.dataset.value === 'technique'
    button.hidden = (button.dataset.value === 'unseal' && !boss.shield) || (special && !fighter)
    button.disabled = state.pending || !active || !fighter?.hp || !!fighter.move || state.phase !== 'online' || (special && !!fighter?.techniqueUsed)
    if (special && fighter) {
      const technique = lobbyTechniques[fighter.classId]
      const text = fighter.techniqueUsed ? `${technique.name} · Usada` : `${technique.name} (5)`
      showText(button, text)
      button.title = `${technique.text} Uma vez por combate.`
    }
  }
  showText(panel.querySelector('[data-lobby-boss-round]')!, active ? `Rodada ${boss.round} · ${roundSeconds ?? 0} s para escolher` : '')
  showText(panel.querySelector('[data-lobby-boss-intent]')!, active ? boss.shield
    ? `${Math.min(2, boss.party.filter(({ hp, move }) => hp > 0 && move === 'unseal').length)} de 2 selos confirmados. Escolham Romper selo na mesma rodada.`
    : all ? 'O chefe prepara um pulso contra todo o grupo.'
    : `O chefe marcou ${target?.name ?? 'o grupo'} para o próximo golpe.` : '')
  showText(panel.querySelector('[data-lobby-boss-choice]')!, active && fighter?.move ? `Ação confirmada: ${fighter.move === 'technique' ? lobbyTechniques[fighter.classId].name : lobbyBossMoves[fighter.move].name}.`
    : active && fighter?.hp === 0 ? 'Você foi abatido. Acompanhe a rodada do grupo.' : '')
  const party = panel.querySelector<HTMLElement>('[data-lobby-boss-party]')!
  const partyKey = JSON.stringify(boss.party)
  if (party.dataset.party !== partyKey) {
    party.dataset.party = partyKey
    party.innerHTML = boss.party.map(({ id, name, hp, maxHp, move, classId }) => `<li data-boss-fighter="${safe(id)}">
      <strong>${safe(name)}</strong><span>${hp}/${maxHp} PV</span>
      <meter aria-label="Vida de ${safe(name)} na atividade" value="${hp}" max="${maxHp}"></meter>
      <small>${hp === 0 ? 'Abatido' : move === 'technique' ? lobbyTechniques[classId].name : move ? lobbyBossMoves[move].name : 'Aguardando'}</small>
    </li>`).join('')
  }
  const last = boss.last
  const fallen = last?.fallen.length ? ` Abatidos: ${last.fallen.join(', ')}.` : ''
  showText(panel.querySelector('[data-lobby-boss-last]')!, last
    ? `Rodada ${last.number}: ${last.damage} de dano ao chefe, ${last.healing} de cura e ${last.incoming} de dano ao grupo.${fallen}` : '')
}
