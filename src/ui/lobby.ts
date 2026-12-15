import { assetUrl } from '../assets'
import { baseName, lobbyName } from '../content/city'
import { className } from '../content/classes'
import { heroVisualArt, type HeroLook } from '../game/hero-appearance'
import type { WalkPose } from '../game/map-walk'
import { lobbySpawns, type Position } from '../game/plaza-ground'
import { lobbyAvailable, type LobbyState } from '../game/lobby'
import { lobbyCapacity, lobbyChatLimit } from '../game/lobby-protocol'
import { lobbyMissions, lobbyModes, lobbySealPositions } from '../game/lobby-activity'
import { lobbyBossField, lobbyBossPanel, paintLobbyBoss } from './lobby-boss'
import { safe } from './html'
import { mapAvatar, paintMapVisitor, poseMapHero, positionMapActor } from './map-avatar'

export function lobbyView(hero: HeroLook & { name: string }, invite?: string): string {
  const background = new URL(assetUrl('santuario-de-selamento.webp'), document.baseURI).href
  return `<section class="view-width base-screen lobby-screen" aria-labelledby="lobby-title">
    <button class="back" data-action="camp">← &nbsp; ${baseName}</button>
    <header class="base-head"><h1 id="lobby-title">${lobbyName}</h1>
      <span class="resource-chip lobby-ready-summary" data-lobby-ready-count aria-live="polite" hidden></span>
    </header>
    <div class="lobby-layout">
      <div class="plaza-map lobby-map panel" style="--lobby-art:url('${background}')">
        <button class="plaza-ground" data-action="lobby-move" aria-label="Mover no santuário" aria-describedby="lobby-controls"></button>
        <div class="lobby-portal-glow" aria-hidden="true"></div>
        <div data-lobby-ritual-markers aria-hidden="true"></div>
        ${lobbyBossField()}
        ${lobbySpawns.map(({ x, y }, index) => `<span class="lobby-spawn" data-lobby-spawn="${index + 1}" aria-hidden="true"
          style="left:${x * 100}%;top:${y * 100}%"></span>`).join('')}
        <span class="plaza-avatar lobby-hero self" data-lobby-hero aria-hidden="true">
          <strong>${safe(hero.name)}</strong><img src="${heroVisualArt(hero, 'side')}" alt="">
        </span>
        <div data-lobby-visitors></div>
      </div>
      <aside class="panel lobby-guide" aria-labelledby="lobby-portal-title">
        <div class="lobby-portal-status">
          <i aria-hidden="true"></i>
          <div><h2 id="lobby-portal-title">Portal Ritual</h2><p data-lobby-portal-status>Selado</p></div>
        </div>
        <p id="lobby-controls">Clique ou toque no piso. No teclado, mantenha WASD ou as setas pressionadas para caminhar.</p>
        ${lobbyAvailable ? `<section class="lobby-room" aria-labelledby="lobby-room-title">
          <h2 id="lobby-room-title">Sala multiplayer</h2>
          <p data-lobby-notice role="status"></p>
          <div data-lobby-entry>
            <button class="button primary" data-action="lobby-create">Criar sala</button>
            <form id="lobby-join">
              <label for="lobby-room-code">Código da sala</label>
              <input id="lobby-room-code" name="room" value="${safe(invite ?? '')}" maxlength="8" autocapitalize="characters" autocomplete="off" spellcheck="false" required>
              <button class="small-button" type="submit">Entrar</button>
            </form>
          </div>
          <div data-lobby-active hidden>
            <label for="lobby-share">Código para compartilhar</label>
            <div class="lobby-share"><input id="lobby-share" readonly>
              <button class="small-button" data-action="lobby-copy">Copiar</button>
              <button class="small-button" data-action="lobby-invite-copy">Copiar convite</button></div>
            <input data-lobby-invite-url aria-label="Link do convite para copiar" readonly hidden>
            <p data-lobby-copy-notice role="status"></p>
            <p data-lobby-count></p>
            <div class="lobby-room-actions">
              <button class="button primary" data-action="lobby-ready">Ficar pronto</button>
              <button class="small-button" data-action="lobby-leave">Sair da sala</button>
            </div>
            <p class="lobby-ready-confirmation" data-lobby-ready-confirmation role="status"><strong></strong></p>
            <section class="lobby-activity" aria-labelledby="lobby-activity-title">
              <h2 id="lobby-activity-title">Atividade</h2>
              <p data-lobby-selection></p>
              <form id="lobby-activity-select">
                <label for="lobby-mission">Missão</label>
                <select id="lobby-mission" name="mission">${Object.entries(lobbyMissions).map(([id, { name }]) => `<option value="${id}">${name}</option>`).join('')}</select>
                <label for="lobby-difficulty">Dificuldade</label>
                <select id="lobby-difficulty" name="difficulty">${Object.entries(lobbyModes).map(([id, { name }]) => `<option value="${id}">${name}</option>`).join('')}</select>
                <button class="small-button" type="submit">Confirmar atividade</button>
              </form>
              <p data-lobby-activity-status role="status"></p>
              <p data-lobby-activity-timer></p>
              <div class="lobby-room-actions">
                <button class="button primary" data-action="lobby-launch" hidden>Iniciar atividade</button>
                <button class="button primary" data-action="lobby-seal" hidden>Canalizar selo <kbd>E</kbd></button>
                <button class="small-button" data-action="lobby-reset" hidden>Voltar à preparação</button>
              </div>
              ${lobbyBossPanel()}
            </section>
            <ol class="lobby-roster" data-lobby-roster aria-label="Vagas do grupo"></ol>
            <section class="lobby-social" aria-labelledby="lobby-chat-title">
              <h2 id="lobby-chat-title">Chat da sala</h2>
              <ol class="lobby-messages" data-lobby-messages role="log" aria-label="Mensagens da sala" tabindex="0"></ol>
              <form id="lobby-chat">
                <label class="visually-hidden" for="lobby-message">Mensagem para a sala</label>
                <input id="lobby-message" name="message" maxlength="${lobbyChatLimit}" placeholder="Mensagem para a sala" autocomplete="off" required>
                <button class="small-button" type="submit">Enviar</button>
              </form>
              <button class="small-button" data-action="lobby-emote" title="Saudação equipada, atalho Y">Saudar <kbd>Y</kbd></button>
            </section>
          </div>
        </section>` : ''}
      </aside>
    </div>
  </section>`
}

export function paintLobby(view: HTMLElement, hero: HeroLook, position: Position, pose: WalkPose): void {
  const actor = view.querySelector<HTMLElement>('[data-lobby-hero]')!
  positionMapActor(actor, position)
  poseMapHero(actor, hero, pose)
  if (pose.frame !== null) delete actor.dataset.emote
}

const powerLabel = new Intl.NumberFormat('pt-BR')

function paintEmote(actor: HTMLElement, emote?: number): void {
  if (emote === undefined) delete actor.dataset.emote
  else if (actor.dataset.emote !== String(emote)) actor.dataset.emote = String(emote)
}

function paintSocial(active: HTMLElement, state: LobbyState): void {
  const log = active.querySelector<HTMLOListElement>('[data-lobby-messages]')!
  if (log.dataset.room !== state.room) {
    log.replaceChildren()
    active.querySelector<HTMLInputElement>('#lobby-message')!.value = ''
    log.dataset.room = state.room
    delete log.dataset.lastMessage
  }
  const tail = state.messages.at(-1)?.id ?? ''
  if (log.dataset.lastMessage !== tail) {
    const entries = new Map([...log.children].map((node) => [(node as HTMLElement).dataset.message, node]))
    const atBottom = log.scrollHeight - log.scrollTop - log.clientHeight < 8
    for (const message of state.messages) {
      if (entries.delete(message.id)) continue
      const row = document.createElement('li')
      row.dataset.message = message.id
      if (message.by) {
        const name = document.createElement('strong')
        name.textContent = message.by + ' '
        row.append(name)
      } else row.className = 'lobby-system-message'
      row.append(document.createTextNode(message.text))
      log.append(row)
    }
    for (const row of entries.values()) row.remove()
    log.dataset.lastMessage = tail
    if (atBottom) log.scrollTop = log.scrollHeight
  }
  for (const button of active.querySelectorAll<HTMLButtonElement>('#lobby-chat button, [data-action="lobby-emote"]')) {
    button.disabled = state.phase !== 'online' || state.pending
  }
}

function setLobbyText(node: Element, value: string): void {
  if (node.textContent !== value) node.textContent = value
}

function paintActivity(view: HTMLElement, active: HTMLElement, map: HTMLElement, state: LobbyState): void {
  const { mission, difficulty, phase, run, seconds } = state.activity
  const waiting = phase === 'waiting'
  const participating = run?.participants.includes(state.self)
  const manages = state.leader === state.self && !!state.self
  const disabled = state.pending || state.phase !== 'online'
  const online = state.players.filter(({ connected }) => connected)
  const minimum = lobbyMissions[mission].minPlayers
  const enough = online.length >= minimum
  const everyoneReady = online.every(({ ready }) => ready)
  const board = map.querySelector<HTMLElement>('[data-lobby-ritual-markers]')!
  const positions = lobbySealPositions(state.activity)
  const sealCount = run?.sealed.length ?? 0
  const staged = !run?.boss && (phase === 'active' || phase === 'complete')
  const markerKey = staged && run ? JSON.stringify([run.id, run.sealed.map(({ node }) => node)]) : ''
  if (board.dataset.ritual !== markerKey) {
    board.dataset.ritual = markerKey
    board.innerHTML = markerKey ? positions.map(({ x, y }, index) => `<i class="lobby-ritual-marker"
      data-ritual-node="${index}" data-sealed="${run?.sealed.some(({ node }) => node === index)}" style="left:${x * 100}%;top:${y * 100}%"></i>`).join('') : ''
  }
  map.dataset.ritualPhase = state.room ? phase : 'waiting'
  setLobbyText(view.querySelector('[data-lobby-portal-status]')!, phase === 'opening' ? 'Abrindo' : phase === 'active' ? 'Aberto' : 'Selado')
  const choose = active.querySelector<HTMLFormElement>('#lobby-activity-select')!
  choose.hidden = !waiting || !manages
  const selected = `${state.room}:${mission}:${difficulty}`
  if (choose.dataset.selection !== selected) {
    choose.dataset.selection = selected
    choose.querySelector<HTMLSelectElement>('#lobby-mission')!.value = mission
    choose.querySelector<HTMLSelectElement>('#lobby-difficulty')!.value = difficulty
  }
  choose.querySelector('button')!.disabled = disabled
  const launch = active.querySelector<HTMLButtonElement>('[data-action="lobby-launch"]')!
  launch.hidden = !waiting || !manages
  launch.disabled = disabled || !enough || !everyoneReady
  const seal = active.querySelector<HTMLButtonElement>('[data-action="lobby-seal"]')!
  seal.hidden = phase !== 'active' || !participating || !!run?.boss
  seal.disabled = disabled
  const reset = active.querySelector<HTMLButtonElement>('[data-action="lobby-reset"]')!
  reset.hidden = !manages || (phase !== 'complete' && phase !== 'expired' && phase !== 'defeated')
  reset.disabled = disabled
  active.querySelector<HTMLButtonElement>('[data-action="lobby-ready"]')!.hidden = !waiting
  setLobbyText(active.querySelector('[data-lobby-selection]')!, `${lobbyMissions[mission].name} · ${lobbyModes[difficulty].name}`)
  const help = {
    waiting: !enough ? `Mínimo de ${minimum} jogadores conectados.` : everyoneReady
      ? 'O grupo está pronto para atravessar o portal.' : 'Aguardando a confirmação do grupo.',
    opening: 'O grupo está atravessando o portal.',
    active: participating ? run?.boss ? 'Escolha uma ação a cada rodada.' : `Selos: ${sealCount}/${positions.length}. Aproxime-se e canalize.` : 'Você está observando esta tentativa.',
    complete: run?.boss ? 'Vitória. O grupo derrotou o Eco do Custódio.' : 'Atividade concluída. O grupo estabilizou os selos.',
    defeated: 'Derrota. O Custódio abateu todo o grupo.',
    expired: 'O tempo acabou. O grupo pode tentar novamente.',
  }
  setLobbyText(active.querySelector('[data-lobby-activity-status]')!, help[phase])
  setLobbyText(active.querySelector('[data-lobby-activity-timer]')!, phase === 'opening' ? `Abre em ${seconds} s` : phase === 'active' ? `${seconds} s restantes` : '')
}

function paintRoster(active: HTMLElement, state: LobbyState): void {
  const list = active.querySelector<HTMLOListElement>('[data-lobby-roster]')!
  const readyButton = active.querySelector<HTMLButtonElement>('[data-action="lobby-ready"]')!
  const own = state.players.find(({ id }) => id === state.self)
  const canManage = state.leader === state.self && !!own
  const key = JSON.stringify([state.room, state.leader, state.self, state.players.map(({
    id, slot, name, classId, presentation, level, power, connected, ready, outfit,
  }) => [id, slot, name, classId, presentation, level, power, connected, ready, heroVisualArt({ classId, presentation, outfit })])])
  if (key !== list.dataset.signature) {
    const focus = document.activeElement
    const restore = focus instanceof HTMLButtonElement && list.contains(focus) ? focus.dataset : undefined
    list.innerHTML = lobbySpawns.map((_, slot) => {
      const player = state.players.find((entry) => entry.slot === slot)
      if (!player) return `<li class="lobby-member lobby-member-empty">Vaga disponível</li>`
      const { id, name, classId, presentation, level, power, connected, ready } = player
      const leader = state.leader === id
      const isSelf = state.self === id
      const status = !connected ? 'Desconectado' : ready ? 'Pronto' : 'Aguardando'
      return `<li class="lobby-member" data-member="${safe(id)}">
        <img src="${safe(heroVisualArt(player))}" alt="">
        <div class="lobby-member-details">
          <strong>${safe(name)}${isSelf ? ' <small>(você)</small>' : ''}</strong>
          <span>${className(classId, presentation)} · Nv. ${level}</span>
          ${power === undefined ? '' : `<span>Poder ${powerLabel.format(power)}</span>`}
          <div class="lobby-member-tags">
            ${leader ? '<span class="lobby-leader-tag">Líder</span>' : ''}
            <span class="lobby-member-status" data-ready="${ready && connected}">${status}</span>
          </div>
        </div>
        ${canManage && !isSelf ? `<div class="lobby-member-actions">
          ${connected ? `<button class="small-button" data-action="lobby-transfer" data-value="${safe(id)}" aria-label="Transferir liderança para ${safe(name)}">Passar liderança</button>` : ''}
          <button class="small-button" data-action="lobby-remove" data-value="${safe(id)}" aria-label="Remover ${safe(name)} da sala">Remover</button>
        </div>` : ''}
      </li>`
    }).join('')
    list.dataset.signature = key
    if (restore) {
      const match = [...list.querySelectorAll('button')].find(({ dataset }) => dataset.action === restore.action && dataset.value === restore.value)
      const target = match ?? readyButton
      target.focus({ preventScroll: true })
    }
  }
  const disabled = state.phase !== 'online' || state.pending
  const confirmed = state.phase === 'online' && !!own?.connected && own.ready
  setLobbyText(active.querySelector('[data-lobby-ready-confirmation] strong')!,
    confirmed && state.activity.phase === 'waiting' ? 'Você está pronto' : '')
  readyButton.disabled = disabled || !own?.connected
  readyButton.dataset.confirmed = String(confirmed)
  const label = own?.ready ? 'Cancelar preparação' : 'Ficar pronto'
  if (readyButton.textContent !== label) readyButton.textContent = label
  for (const button of list.querySelectorAll('button')) button.disabled = disabled
}

export async function copyLobbyCode(view: HTMLElement, room: string): Promise<void> {
  const input = view.querySelector<HTMLInputElement>('#lobby-share')
  const notice = view.querySelector<HTMLElement>('[data-lobby-copy-notice]')
  if (!room || !input || !notice) return
  try {
    await navigator.clipboard.writeText(room)
    if (input.value === room) notice.textContent = 'Código copiado.'
  } catch {
    if (input.value !== room || !input.isConnected) return
    input.focus()
    input.select()
    notice.textContent = 'Código selecionado para copiar.'
  }
}

export async function copyLobbyInvite(view: HTMLElement, room: string): Promise<void> {
  const notice = view.querySelector<HTMLElement>('[data-lobby-copy-notice]')
  const input = view.querySelector<HTMLInputElement>('[data-lobby-invite-url]')
  if (!room || !notice || !input) return
  const invite = new URL('./', document.baseURI)
  invite.searchParams.set('sala', room)
  try {
    await navigator.clipboard.writeText(invite.href)
    notice.textContent = 'Convite copiado.'
  } catch {
    if (!input.isConnected) return
    input.value = invite.href
    input.hidden = false
    input.focus()
    input.select()
    notice.textContent = 'Convite selecionado para copiar.'
  }
}

export function paintLobbyRoom(view: HTMLElement, state: LobbyState): void {
  const board = view.querySelector<HTMLElement>('[data-lobby-visitors]')!
  const map = board.parentElement!
  const self = map.querySelector<HTMLElement>('[data-lobby-hero]')!
  const own = state.players.find(({ id }) => id === state.self)
  const showingReadiness = state.activity.phase === 'waiting' && state.phase === 'online'
  if (own) self.dataset.lobbySlot = String(own.slot)
  else delete self.dataset.lobbySlot
  self.toggleAttribute('data-lobby-ready', showingReadiness && !!own?.connected && own.ready)
  paintEmote(self, self.classList.contains('map-walking') ? undefined : own?.emote)
  const existing = new Map([...board.querySelectorAll<HTMLElement>('[data-visitor]')].map((node) => [node.dataset.visitor, node]))
  const aspect = map.clientHeight / Math.max(1, map.clientWidth)
  for (const entry of state.players) {
    if (entry.id === state.self) continue
    const node = existing.get(entry.id) ?? board.appendChild(mapAvatar(entry))
    existing.delete(entry.id)
    node.classList.add('lobby-hero')
    node.dataset.lobbySlot = String(entry.slot)
    node.toggleAttribute('data-lobby-ready', showingReadiness && entry.connected && entry.ready)
    node.classList.toggle('lobby-away', !entry.connected)
    node.title = `${entry.name} · ${className(entry.classId, entry.presentation)} · Nv. ${entry.level}${entry.connected ? '' : ' · Desconectado'}`
    const label = node.querySelector('strong')!
    const text = entry.connected ? entry.name : `${entry.name} · ausente`
    if (label.textContent !== text) label.textContent = text
    paintMapVisitor(node, entry, aspect, entry.direction)
    paintEmote(node, entry.emote)
  }
  for (const node of existing.values()) node.remove()
  const readyCount = view.querySelector<HTMLElement>('[data-lobby-ready-count]')!
  const online = state.players.filter(({ connected }) => connected).length
  const ready = state.players.filter(({ ready, connected }) => ready && connected).length
  readyCount.hidden = online === 0
  readyCount.toggleAttribute('data-all-ready', showingReadiness && online > 0 && ready === online)
  const summary = `Prontos: ${ready}/${online}`
  if (readyCount.textContent !== summary) readyCount.textContent = summary
  paintLobbyBoss(view, state)
  if (!lobbyAvailable) return
  const entry = view.querySelector<HTMLElement>('[data-lobby-entry]')!
  const active = view.querySelector<HTMLElement>('[data-lobby-active]')!
  entry.hidden = !!state.room
  active.hidden = !state.room
  for (const field of entry.querySelectorAll('button, input')) (field as HTMLButtonElement | HTMLInputElement).disabled = state.phase === 'connecting'
  const code = active.querySelector('input')!
  if (code.value !== state.room) {
    code.value = state.room
    active.querySelector<HTMLInputElement>('[data-lobby-invite-url]')!.hidden = true
    active.querySelector('[data-lobby-copy-notice]')!.textContent = ''
  }
  const count = active.querySelector('[data-lobby-count]')!
  const reserved = state.players.length - online
  const players = state.players.length ? `${online}/${lobbyCapacity} online${reserved ? ` · ${reserved} em reconexão` : ''}` : ''
  if (count.textContent !== players) count.textContent = players
  const notice = view.querySelector('[data-lobby-notice]')!
  const message = state.notice || (state.room ? 'Sala conectada.' : '')
  if (notice.textContent !== message) notice.textContent = message
  if (state.room) {
    paintRoster(active, state)
    paintActivity(view, active, map, state)
    paintSocial(active, state)
  } else {
    map.dataset.ritualPhase = 'waiting'
    map.querySelector<HTMLElement>('[data-lobby-ritual-markers]')!.replaceChildren()
    setLobbyText(view.querySelector('[data-lobby-portal-status]')!, 'Selado')
  }
}
