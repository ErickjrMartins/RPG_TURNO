import { heroAppearanceEvents, heroOutfit, profileLook } from './game/hero-appearance'
import { balance } from './content/balance'
import { installBalance } from './content/balance/runtime'
import { AccountCampaign, AccountError, accountAction, presentAccountBattle, type AccountAction, type AccountOverview } from './persistence/account-campaign'
import type { CampaignOutcome } from './server/progression-engine'
import { starterBrooch } from './ui/tutorial'
import { accountView, rewardNotice } from './ui/account'
import { isEquipmentRate } from './content/rarities'
import { equipmentTier, tierChallengeZone } from './content/equipment-tiers'
import { familyMaterial, type StockId } from './content/materials'
import type { ZoneId } from './content/campaign'
import { materialExpeditions, type MaterialSource } from './domain/material-expeditions'
import { firstForgeModel, firstForgePiece } from './domain/first-forge'
import { relicSpec, type RelicId } from './content/relics'
import { Plaza } from './game/plaza'
import { Lobby } from './game/lobby'
import { lobbyCodePattern } from './game/lobby-protocol'
import { lobbySealDistance, lobbySealPositions, readLobbySelection } from './game/lobby-activity'
import { isLobbyBossMove, lobbyBossMoves, type LobbyBossMove } from './game/lobby-boss'
import { isBoundCurse } from './content/bindings'
import { bindCurse } from './domain/bindings'
import { lobbyGround, lobbySpawns, plazaGround, skyGround, type Position } from './game/plaza-ground'
import { MapWalk } from './game/map-walk'
import { paintSky, skyPortal, skyPortalNear, skySpawn, skyView, type SkyState } from './ui/sky'
import { paintPlaza, plazaView } from './ui/plaza'
import { copyLobbyCode, copyLobbyInvite, lobbyView, paintLobby, paintLobbyRoom } from './ui/lobby'
import { type MageNodeId } from './content/mage'
import { isMageNode, resetMageTree, toggleMageSlot, trainMageNode } from './domain/mage'
import { mageView } from './ui/mage'
import '@fontsource-variable/cinzel'
import '@fontsource-variable/dm-sans'
import './style.css'
import './ui/boss-hud.css'
import './ui/player-hud.css'
import './ui/forge.css'
import './ui/lobby.css'
import './ui/game-interface.css'
import { skillsByClass, troops, type EncounterId } from './content/adventure'
import { classes, classIds, type ClassId, type Presentation } from './content/classes'
import { styleSlotsIds, type StyleSlot } from './content/wardrobe'
import type { BuildingId } from './content/city'
import { advanceBattle, battleScore, playerAction, skillBlocked, startBattle, type Battle, type BattleEvent } from './domain/battle'
import { exchangeCore, isZone, redeemEnergy, sweepZone } from './domain/campaign'
import { craftRelic } from './domain/crafting'
import { combatPowerFor } from './domain/combat-power'
import { materialActions, workMaterial } from './domain/materials'
import { sellRelic } from './domain/merchant'
import { smithingAction, smithRelic } from './domain/smithing'
import { claimLogin, claimRecharge, earnAppearance, isPack, openSeason, simulateRecharge, spinAltar } from './domain/events'
import { isAppearance, wearAppearance } from './domain/wardrobe'
import { harvestFarm, improveBuilding, isBuildingId, updateCity } from './domain/city'
import { battleCreditTerms, equip, expandRelicary, hire, levelFor, isTroop, moveRecruit, newProfile, settleAttempt, startAttempt, trainRecruit, unequip, type Profile } from './domain/profile'
import { creditQuote } from './domain/economy'
import { grantTestItem, setTestProgress } from './domain/test-admin'
import { attuneRelic, chooseLineage, chooseMastery, dismantleRelic, dismantleRelics, gradeRelic, isGearSlot, isGlyph, isLineage, isPath, isPin, isRelicId, isStock, lockRelic, markRelicSet, organizeRelics, removePin, reserveEquipBlock, setPin, toggleGlyph, trainMastery, type Relicary } from './domain/relicary'
import { isEquipmentSet } from './content/equipment-sets'
import { isDungeonDifficulty, type DungeonDifficulty } from './content/dungeon-modes'
import { dungeonRoute } from './content/dungeons'
import { dungeonRewardQuote, exchangeDungeonSeal } from './domain/dungeons'
import { fulfillCommission, pinCommission } from './domain/commissions'
import { evolveEquipment, transferEquipment } from './domain/equipment-migration'
import { strengthenRelic } from './domain/strengthening'
import { GameAudio, type Cue } from './game/audio'
import type { ArenaScene } from './game/stage'
import { pendingRevision, SaveRepository } from './persistence/save'
import { battleView, resultView } from './ui/combat'
import { BossHud } from './ui/boss-hud'
import { PlayerHud } from './ui/player-hud'
import { eventsView, wardrobeView } from './ui/events'
import { missionsView } from './ui/campaign'
import { campView, updateCityView } from './ui/city'
import type { FormationViewState } from './ui/formation'
import { filters, paintRelicSelection, relicaryView, relicSelection, type RelicFilter } from './ui/relicary'
import type { CraftAchievement, RelicSmithViewState } from './ui/smithing'
import { workbenchPiece, workbenchTabs, workbenchView, type WorkbenchTab } from './ui/workbench'
import { InventoryPreview } from './ui/inventory-preview'
import { createView, titleView } from './ui/foundation'
import { message, sigil } from './ui/html'
import { mountPortraitMotion } from './ui/portrait-motion'
import { testAdminView } from './ui/test-admin'

const app = document.querySelector<HTMLDivElement>('#app')
if (!app) throw new Error('A interface do jogo está indisponível.')
const root = app

root.innerHTML = `
  <div class="game-shell">
    <header class="topbar">
      <div class="view-width topbar-inner">
        <button class="brand" type="button" data-action="title" aria-label="Warjutsu, voltar ao título">
          ${sigil}<b>Warjutsu</b>
        </button>
        <div class="topbar-actions">
          <button type="button" class="audio-button" data-action="account-open" hidden>Minha campanha</button>
          <button type="button" class="audio-button test-admin-button" data-action="test-admin-open" hidden>Testes</button>
          <a class="small-button" href="?balance-studio=1" data-balance-studio hidden>Balance Studio</a>
          <button class="audio-button" data-action="audio" aria-label="Áudio" aria-pressed="true"><span aria-hidden="true">♪</span> <span id="audio-text">Áudio ligado</span></button>
        </div>
      </div>
    </header>
    <div data-default-hud><div class="view-width player-hud-slot" data-player-hud hidden></div></div>
    <main id="view" aria-busy="true"><p class="loading">Carregando Warjutsu…</p></main>
    <p class="visually-hidden" role="status" data-forge-status></p>
    <div class="stage-storage" aria-hidden="true"><div id="phaser-stage"></div></div>
    <footer class="game-footer"><div class="view-width footer-inner"><span>VERSÃO 0.48.1 · BALANCEAMENTO <span data-balance-revision>${balance.revision}</span></span><span data-save-mode>SALVAMENTO NESTE NAVEGADOR</span></div></footer>
  </div>`

const view = root.querySelector<HTMLElement>('#view')!
const accountButton = root.querySelector<HTMLButtonElement>('[data-action="account-open"]')!
const saveModeLabel = root.querySelector<HTMLElement>('[data-save-mode]')!
const balanceRevisionLabel = root.querySelector<HTMLElement>('[data-balance-revision]')!
const forgeStatus = root.querySelector<HTMLElement>('[data-forge-status]')!
const audioButton = root.querySelector<HTMLButtonElement>('[data-action="audio"]')!
const audioText = root.querySelector<HTMLElement>('#audio-text')!
const testAdminButton = root.querySelector<HTMLButtonElement>('[data-action="test-admin-open"]')!
const defaultHud = root.querySelector<HTMLElement>('[data-default-hud]')!
const playerHudHost = root.querySelector<HTMLElement>('[data-player-hud]')!
const stageStorage = root.querySelector<HTMLElement>('.stage-storage')!
const stageHost = root.querySelector<HTMLElement>('#phaser-stage')!
const audio = new GameAudio()
const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)')
const draft = { name: '', classId: 'warrior' as ClassId, presentation: 'masculine' as Presentation }
type MapSurface = 'plaza' | 'sky' | 'lobby'
type GameScreen = 'title' | 'account' | 'create' | 'camp' | 'battle' | 'result' | 'relicary' | 'forge' | 'missions' | 'wardrobe' | 'events' | 'mage' | 'test-admin' | MapSurface
let screen: GameScreen = 'title'
let account: AccountCampaign | undefined
let accountOverview: AccountOverview | undefined
let accountNotice = ''
let localCampaign: { profile: Profile | null; rules: typeof balance } | undefined
let testAdminAllowed = false
let testAdminChecking = false
let testAdminReturn: GameScreen = 'camp'
let testAdminNotice = ''
let restartTestBattle = false
let profile: Profile | null = null
const inventoryPreview = new InventoryPreview(view, () => profile)
let repository: SaveRepository | undefined
let arena: ArenaScene | undefined
let stageLoading = false
let stageFailed = false
let stopPortrait: (() => void) | undefined
let error = ''
let busy = false
let battle: Battle | undefined
const bossHud = new BossHud()
const playerHud = new PlayerHud(playerHudHost, reducedMotion)
let selected = ''
let overcharge = false
let history: string[] = []
let speed = 1
let paceChosen = false
let skip = reducedMotion.matches
let paused = false
let attackImpact: (() => void) | undefined
let attackFinishing = false
let timer: number | undefined
let building: BuildingId = 'barracks'
let cityInspectorOpen = false
let formation: FormationViewState = { notice: '' }
let battleLogOpen = false
let skillInfoOpen = false
let earned = { gold: 0, xp: 0, dailyLoss: 0, capacityLoss: 0 }
let challenge = false
let mapZone: ZoneId | undefined
let materialHunt: StockId | undefined
let activeSource: MaterialSource | undefined
let returnRecipe: string | undefined
let huntModes: { challenge: boolean; dungeonMode: DungeonDifficulty } | undefined
let partySize = 2
let dungeonMode: DungeonDifficulty = 'normal'
let dungeonMessage = ''
let commissionTier: number | undefined
let wardrobeSlot: StyleSlot = 'mantle'
let receiptChecked = false
let mageNode: MageNodeId = 'focus'
const mapWalk = new MapWalk()
let walkingMap: MapSurface | undefined
const plaza = new Plaza((state) => {
  if (screen === 'plaza' && profile && view.querySelector('.plaza-screen')) paintPlaza(view, profile, state, mapWalk.pose)
})
window.addEventListener('pagehide', () => {
  plaza.leave()
  stopLobbyKeyboard()
})
const relicState = {
  tab: 'recipes' as WorkbenchTab, recipe: undefined as RelicId | undefined,
  quick: '',
  filter: 'Tudo' as RelicFilter, chosen: '', bulk: false, family: 1, crafted: undefined as CraftAchievement | undefined,
  workshop: { tier: 1, selected: '', message: '' },
  smith: {} as RelicSmithViewState,
}
let relicFromSky = false
let relicFromCamp = false
let forgeReturn: 'camp' | 'relicary' = 'camp'
let sky: SkyState = { position: skySpawn, step: false, showBindings: false }
const inviteUrl = new URL(location.href)
const inviteParam = inviteUrl.searchParams.get('sala') ?? ''
let roomInvite = import.meta.env.MODE !== 'portable' && lobbyCodePattern.test(inviteParam) ? inviteParam : undefined

let lobbyPosition: Position = lobbySpawns[0]
let announcedLobbyRun: string | undefined
let playedLobbyRound = ''
const lobby = new Lobby(() => ({ ...lobbyPosition, direction: mapWalk.pose.direction }), (state, place) => {
  if (screen !== 'lobby' || !profile || !view.querySelector('.lobby-screen')) return
  if (state.room && state.room === roomInvite) {
    roomInvite = undefined
    inviteUrl.searchParams.delete('sala')
    window.history.replaceState(null, '', inviteUrl.href)
  }
  if (place) {
    stopLobbyKeyboard()
    mapWalk.stop()
    lobbyPosition = place
    mapWalk.pose.direction = place.direction
    paintLobby(view, profileLook(profile), lobbyPosition, mapWalk.pose)
  }
  if (state.activity.phase === 'opening' && state.activity.run?.id !== announcedLobbyRun) {
    announcedLobbyRun = state.activity.run?.id
    audio.play('arcane-void')
  }
  const boss = state.activity.run?.boss
  if (boss?.last) {
    const roundKey = `${state.activity.run?.id}:${boss.last.number}`
    if (playedLobbyRound !== roundKey) {
      playedLobbyRound = roundKey
      audio.play(state.activity.phase === 'complete' ? 'victory' : state.activity.phase === 'defeated' ? 'defeat' : 'hit')
    }
  }
  paintLobbyRoom(view, state)
})

function lobbyHeroFor(player: Profile) {
  const look = profileLook(player)
  return { ...player.hero, outfit: heroOutfit(look)?.id ?? look.outfit, level: levelFor(player.hero.xp), power: combatPowerFor(player) }
}

function channelLobbySeal(): void {
  const { activity, self } = lobby.state
  const { run, phase } = activity
  if (phase !== 'active' || !run?.participants.includes(self)) return
  let closest: { node: number; distance: number } | undefined
  for (const [node, position] of lobbySealPositions(activity).entries()) {
    if (run.sealed.some((entry) => entry.node === node)) continue
    const distance = lobbySealDistance(lobbyPosition, position)
    if (!closest || distance < closest.distance) closest = { node, distance }
  }
  if (closest) lobby.command({ action: 'seal', run: run.id, node: closest.node })
}

function chooseLobbyBossMove(move: LobbyBossMove): void {
  const { run, phase } = lobby.state.activity
  const boss = run?.boss
  const fighter = boss?.party.find(({ id }) => id === lobby.state.self)
  if (phase === 'active' && run && boss && fighter?.hp && !fighter.move) {
    lobby.command({ action: 'fight', run: run.id, round: boss.round, move })
  }
}
const groundByMap = { sky: skyGround, plaza: plazaGround, lobby: lobbyGround }
const mapDirections: Record<string, readonly [number, number]> = {
  arrowleft: [-1, 0], arrowright: [1, 0], arrowup: [0, -1], arrowdown: [0, 1],
  a: [-1, 0], d: [1, 0], w: [0, -1], s: [0, 1],
}
const lobbyKeys = new Set<string>()
const textControl = 'input, textarea, select, [contenteditable]:not([contenteditable="false"])'

function lobbyDirection(): Position {
  const right = lobbyKeys.has('d') || lobbyKeys.has('arrowright')
  const left = lobbyKeys.has('a') || lobbyKeys.has('arrowleft')
  const up = lobbyKeys.has('w') || lobbyKeys.has('arrowup')
  const down = lobbyKeys.has('s') || lobbyKeys.has('arrowdown')
  return { x: Number(right) - Number(left), y: Number(down) - Number(up) }
}

function startLobbyKeyboard(key: string): void {
  const map = view.querySelector<HTMLElement>('.lobby-map')
  if (!profile || !map) return
  const alreadyWalking = lobbyKeys.size > 0
  lobbyKeys.add(key)
  if (alreadyWalking) return
  const hero = profileLook(profile)
  walkingMap = 'lobby'
  mapWalk.steer(lobbyPosition, map.clientHeight / Math.max(1, map.clientWidth), lobbyDirection, lobbyGround, (position) => {
    lobbyPosition = position
    paintLobby(view, hero, position, mapWalk.pose)
  })
}

function stopLobbyKeyboard(): void {
  if (!lobbyKeys.size) return
  lobbyKeys.clear()
  mapWalk.stop()
  if (screen === 'lobby' && profile) paintLobby(view, profileLook(profile), lobbyPosition, mapWalk.pose)
}

function mapPosition(surface: MapSurface): Position {
  if (surface === 'sky') return sky.position
  return surface === 'lobby' ? lobbyPosition : plaza.state.position
}

function moveOnMap(surface: MapSurface, x: number, y: number): void {
  const map = view.querySelector<HTMLElement>('.plaza-map')
  if (screen !== surface || !profile || !map || busy) return
  if (surface === 'lobby') stopLobbyKeyboard()
  const start = mapPosition(surface)
  const destination = groundByMap[surface](x, y)
  const fast = surface === 'sky' && sky.step
  let dashEffect = fast
  const hero = profileLook(profile)
  walkingMap = surface
  mapWalk.move(start, destination, map.clientHeight / Math.max(1, map.clientWidth), fast, (position, finished) => {
    if (surface === 'sky') {
      sky.position = position
      paintSky(view, sky, hero, mapWalk.pose, dashEffect && !finished)
      dashEffect = false
    } else if (surface === 'lobby') {
      lobbyPosition = position
      paintLobby(view, hero, position, mapWalk.pose)
    } else plaza.move(position.x, position.y, finished)
  })
}

window.setInterval(() => {
  if (screen === 'camp' && profile && !busy && !updateCityView(view, profile, building, Date.now())) render()
}, 500)

function renderAudio(): void {
  audioButton.setAttribute('aria-pressed', String(audio.enabled))
  audioText.textContent = audio.enabled ? 'Áudio ligado' : 'Áudio desligado'
}

function canOpenTestAdmin(): boolean {
  return !!profile && !account && !busy && !testAdminChecking && testAdminAllowed
    && !['title', 'create', 'result', 'plaza', 'test-admin'].includes(screen)
    && (screen !== 'battle' || (battle?.phase === 'player' && !arrivalActive()))
}

function renderTestAdminButton(): void {
  testAdminButton.hidden = !canOpenTestAdmin()
}

async function checkTestAdmin(): Promise<boolean> {
  if (import.meta.env.MODE === 'portable' || !navigator.onLine) return false
  try {
    const response = await fetch(new URL('api/test-admin/access', document.baseURI), {
      cache: 'no-store', redirect: 'error', signal: AbortSignal.timeout(5000),
    })
    return response.ok && (await response.json()).allowed === true
  } catch {
    return false
  }
}

function refreshTestAdminAccess(): void {
  void checkTestAdmin().then((allowed) => {
    testAdminAllowed = allowed && navigator.onLine
    renderTestAdminButton()
  })
}

function paintBattle(events: readonly BattleEvent[] = []): void {
  if (screen !== 'battle' || !battle || !profile || !arena) return
  if (arena.scene.isPaused()) arena.scene.resume()
  arena.show(battle.attempt.id, profileLook(profile), profile.wardrobe.looks, battle.units, events, !skip && !reducedMotion.matches, speed, paused)
}

function arrivalActive(): boolean {
  return !skip && !reducedMotion.matches && (stageLoading || !!arena?.entering)
}

function syncBattleMusic(): void {
  const attempt = screen === 'battle' && battle && battle.phase !== 'victory' && battle.phase !== 'defeat'
    ? battle.attempt : null
  const track = !attempt ? null : attempt.encounter === 'ruins' ? 0
    : attempt.encounter === 'gate' ? 1 : attempt.id % 2 === 0 ? 1 : 0
  audio.setBattleMusic(track, paused || document.hidden)
}

document.addEventListener('visibilitychange', syncBattleMusic)

function render(focusHeading = false, events: readonly BattleEvent[] = []): void {
  inventoryPreview.hide()
  root.dataset.screen = screen
  root.dataset.cityWorkspace = String(screen === 'relicary' && relicFromCamp)
  if (screen !== 'battle' && screen !== 'camp') defaultHud.append(playerHudHost)
  syncBattleMusic()
  if (walkingMap && screen !== walkingMap) {
    if (walkingMap === 'lobby') stopLobbyKeyboard()
    mapWalk.stop()
    walkingMap = undefined
  }
  if (screen !== 'plaza') plaza.leave()
  if (screen !== 'lobby') lobby.leave()
  stopPortrait?.()
  stopPortrait = undefined
  const active = document.activeElement instanceof HTMLElement && view.contains(document.activeElement) ? document.activeElement : null
  stageStorage.append(stageHost)
  view.setAttribute('aria-busy', String(busy))
  accountButton.hidden = !account || screen === 'account'
  saveModeLabel.textContent = account ? 'SALVAMENTO NA CONTA' : 'SALVAMENTO NESTE NAVEGADOR'
  balanceRevisionLabel.textContent = balance.revision
  playerHud.paint(screen === 'title' || screen === 'create' ? null : profile, screen === 'battle' ? battle : undefined)
  if (screen === 'account') {
    view.innerHTML = accountView(profile, accountOverview, error, accountNotice, busy)
  } else if (screen === 'create') {
    view.innerHTML = createView(draft, error, busy)
    const portrait = view.querySelector<HTMLElement>('.character-portrait')
    if (portrait) stopPortrait = mountPortraitMotion(portrait, draft.classId, draft.presentation, reducedMotion)
  } else if (screen === 'test-admin' && profile) {
    view.innerHTML = testAdminView(profile, testAdminReturn === 'battle', busy, error, testAdminNotice)
  } else if (screen === 'battle' && profile && battle) {
    const skill = battle.skills.find((entry) => entry.id === selected) ?? battle.skills[0]!
    if (!view.querySelector('.battle')) {
      view.innerHTML = `<section class="view-width battle" aria-labelledby="battle-title">
        <div data-battle-heading></div>
        <div data-battle-arena>
          <div data-arena-content></div><div class="field-hud" data-scene-hud></div><div class="boss-hud-slot" data-boss-hud></div>
        </div>
        <div data-battle-body></div>
      </section>`
    }
    mountStage()
    paintBattle(events)
    const arriving = arrivalActive()
    const display = battleView({ battle, profile, selected: skill, history, error, speed, skip, paused, saving: busy,
      overcharge, tutorial, skillsUsed, battleLogOpen, skillInfoOpen, arriving, heroArriving: arriving && (stageLoading || !!arena?.heroEntering),
      opening: events.some((event) => event.kind === 'abyss-start') })
    view.querySelector<HTMLElement>('[data-battle-heading]')!.innerHTML = display.heading
    const frame = view.querySelector<HTMLElement>('[data-battle-arena]')!
    frame.className = display.arenaClass
    frame.setAttribute('style', display.arenaStyle)
    frame.querySelector<HTMLElement>('[data-arena-content]')!.innerHTML = display.arena
    view.querySelector<HTMLElement>('[data-battle-body]')!.innerHTML = display.body
    bossHud.paint(view.querySelector<HTMLElement>('[data-boss-hud]')!, battle, events, !skip && !reducedMotion.matches, paused, speed)
    view.querySelector('[data-stage-slot]')?.append(stageHost)
  } else if (screen === 'result' && profile && battle) {
    view.innerHTML = resultView(battle, profile, earned)
  } else if (screen === 'plaza' && profile) {
    view.innerHTML = plazaView()
    paintPlaza(view, profile, plaza.state, mapWalk.pose)
  } else if (screen === 'sky' && profile) {
    view.innerHTML = skyView(profile, sky, error)
    paintSky(view, sky, profileLook(profile), mapWalk.pose)
  } else if (screen === 'lobby' && profile) {
    view.innerHTML = lobbyView(profileLook(profile), roomInvite)
    paintLobby(view, profileLook(profile), lobbyPosition, mapWalk.pose)
    paintLobbyRoom(view, lobby.state)
  } else if (screen === 'mage' && profile) {
    view.innerHTML = mageView(profile, mageNode, error)
  } else if (screen === 'wardrobe' && profile) {
    view.innerHTML = wardrobeView(profile, wardrobeSlot, error)
  } else if (screen === 'events' && profile) {
    view.innerHTML = eventsView(profile, error, receiptChecked, !!account)
  } else if (screen === 'missions' && profile) {
    const hunt = materialHunt ? { item: materialHunt, sources: materialExpeditions(profile, materialHunt), active: activeSource?.key } : undefined
    view.innerHTML = missionsView(profile, challenge, partySize, error, dungeonMode, dungeonMessage, commissionTier, mapZone, hunt)
  } else if (screen === 'relicary' && profile) {
    view.innerHTML = relicaryView(profile, relicState, error, relicFromSky)
  } else if (screen === 'forge' && profile) {
    const openRecipes = new Set([...view.querySelectorAll<HTMLDetailsElement>('details[data-forge-recipe][open]')].map(({ dataset }) => dataset.forgeRecipe))
    const scrollables = '[data-workbench-scroll]'
    const positions = new Map([...view.querySelectorAll<HTMLElement>(scrollables)].map((element) =>
      [element.dataset.workbenchScroll, { left: element.scrollLeft, top: element.scrollTop }]))
    view.innerHTML = workbenchView(profile, relicState, forgeReturn, error)
    for (const element of view.querySelectorAll<HTMLElement>(scrollables)) {
      const position = positions.get(element.dataset.workbenchScroll)
      if (position) {
        element.scrollTo(position)
      } else {
        const selected = element.querySelector('[aria-pressed="true"]')?.getBoundingClientRect()
        if (selected) {
          const bounds = element.getBoundingClientRect()
          element.scrollBy(Math.max(0, selected.right - bounds.right + 6), Math.max(0, selected.bottom - bounds.bottom + 6))
        }
      }
    }
    for (const recipe of view.querySelectorAll<HTMLDetailsElement>('details[data-forge-recipe]')) recipe.open = openRecipes.has(recipe.dataset.forgeRecipe) || (!!returnRecipe && recipe.dataset.forgeRecipe === returnRecipe)
    returnRecipe = undefined
  } else if (screen === 'camp' && profile) {
    defaultHud.append(playerHudHost)
    view.innerHTML = campView(profile, error, building, Date.now(), cityInspectorOpen, formation)
  } else {
    view.innerHTML = titleView(profile, error, import.meta.env.MODE !== 'portable', roomInvite)
  }
  const hudDestination = view.querySelector('[data-scene-hud]')
  if (hudDestination && playerHudHost.parentElement !== hudDestination) hudDestination.append(playerHudHost)
  if (screen !== 'battle') {
    bossHud.clear()
    attackImpact = undefined
    attackFinishing = false
    arena?.stopHeroAttack()
    if (arena?.scene.isActive()) arena.scene.pause()
  }
  renderTestAdminButton()
  if (focusHeading) {
    const heading = view.querySelector<HTMLElement>('h1')
    heading?.setAttribute('tabindex', '-1')
    heading?.focus({ preventScroll: true })
    window.scrollTo(0, 0)
  } else if (active?.id) {
    view.querySelector<HTMLElement>(`#${CSS.escape(active.id)}`)?.focus({ preventScroll: true })
  } else if (active?.dataset.action) {
    const action = CSS.escape(active.dataset.action)
    const value = active.dataset.value
    const selector = value === undefined ? `[data-action="${action}"]` : `[data-action="${action}"][data-value="${CSS.escape(value)}"]`
    view.querySelector<HTMLElement>(selector)?.focus({ preventScroll: true })
  }
}

heroAppearanceEvents.addEventListener('ready', () => {
  if (screen === 'lobby' && profile && view.querySelector('.lobby-screen')) {
    paintLobby(view, profileLook(profile), lobbyPosition, mapWalk.pose)
    paintLobbyRoom(view, lobby.state)
  } else if (screen === 'plaza' && profile && view.querySelector('.plaza-screen')) {
    paintPlaza(view, profile, plaza.state, mapWalk.pose)
  } else if (profile || screen === 'create') render()
})

async function save(change: (current: Profile | null) => Profile, onSuccess: () => void): Promise<void> {
  if (busy) return
  if (!repository) {
    error = 'O salvamento local está indisponível neste navegador.'
    render()
    return
  }
  error = ''
  busy = true
  render()
  const previousScreen = screen
  try {
    profile = await repository.commit(profile?.revision ?? null, change)
    onSuccess()
  } catch (cause) {
    error = message(cause)
  } finally {
    busy = false
    render(previousScreen !== screen)
  }
}

async function accountSave(action: AccountAction, onSuccess: (result: Awaited<ReturnType<AccountCampaign['send']>>) => void = () => {}): Promise<void> {
  if (!account || busy) return
  const session = account
  const previousScreen = screen
  busy = true
  error = ''
  render()
  try {
    const result = await session.send(action)
    profile = result.profile
    onSuccess(result)
  } catch (cause) {
    error = message(cause)
    if (cause instanceof AccountError && cause.status === 409) {
      try {
        const state = await session.load()
        profile = state.profile
        if (screen === 'battle' && state.battle) enterBattle(state.battle)
        else if (screen === 'battle') screen = 'account'
      } catch { /* Keep the original conflict visible. */ }
    }
  } finally {
    busy = false
    render(previousScreen !== screen)
    schedule()
  }
}

async function openAccount(claimRun?: string): Promise<void> {
  if (busy) return
  stopTimer()
  if (!account) {
    localCampaign = { profile, rules: balance }
    account = new AccountCampaign()
    profile = null
    accountNotice = ''
  }
  screen = 'account'
  busy = true
  accountOverview = undefined
  render(true)
  try {
    const state = await account.load()
    profile = state.profile
    battle = state.battle ?? undefined
    accountOverview = await account.overview()
  } catch (cause) {
    error = message(cause)
  } finally {
    busy = false
    render()
  }
  if (claimRun && profile && !profile.pending && accountOverview?.rewards.some(({ run }) => run === claimRun)) {
    await accountOverviewAction(accountAction('coop-reward', { run: claimRun }))
  } else if (claimRun && profile && !profile.pending && !error) {
    accountNotice = 'Esta vitória já foi resgatada ou atingiu o limite diário deste chefe.'
    render()
  }
}

function leaveAccount(): void {
  if (!account) return
  profile = localCampaign?.profile ?? null
  if (localCampaign) installBalance(localCampaign.rules)
  localCampaign = undefined
  account = undefined
  accountOverview = undefined
  accountNotice = ''
  battle = undefined
}

async function accountOverviewAction(action: AccountAction): Promise<void> {
  await accountSave(action, ({ outcome }) => {
    accountNotice = outcome?.kind === 'coop-reward' ? rewardNotice(outcome) : 'Acompanhamento iniciado.'
  })
  if (!error && account && screen === 'account') await openAccount()
}

function campaign(change: (current: Profile) => Profile, onSuccess: (outcome?: CampaignOutcome) => void = () => {}, online?: AccountAction): Promise<void> {
  if (account) {
    if (online) return accountSave(online, ({ outcome }) => onSuccess(outcome))
    error = 'Esta ação só está disponível na campanha local.'
    render()
    return Promise.resolve()
  }
  return save((current) => {
    if (!current) throw new Error('Crie um herói antes de começar.')
    return change(updateCity(current, Date.now()))
  }, onSuccess)
}

async function openTestAdmin(): Promise<void> {
  if (!canOpenTestAdmin()) return
  const previous = screen
  testAdminChecking = true
  testAdminButton.disabled = true
  testAdminAllowed = await checkTestAdmin()
  testAdminChecking = false
  testAdminButton.disabled = false
  if (screen !== previous || !canOpenTestAdmin()) return renderTestAdminButton()
  testAdminReturn = previous
  testAdminNotice = ''
  restartTestBattle = false
  stopTimer()
  screen = 'test-admin'
  render(true)
}

async function saveTestChanges(form: HTMLFormElement): Promise<void> {
  if (screen !== 'test-admin' || !testAdminAllowed || testAdminChecking || busy) return
  const values = new FormData(form)
  testAdminChecking = true
  testAdminAllowed = await checkTestAdmin()
  testAdminChecking = false
  if (screen !== 'test-admin') return
  if (!testAdminAllowed) {
    error = 'O acesso ao painel não está disponível. Volte ao jogo e confira sua conexão e conta.'
    render()
    return
  }
  const granting = form.id === 'test-admin-item'
  const number = (field: string) => {
    const value = values.get(field)
    return typeof value === 'string' && value.trim() ? Number(value) : Number.NaN
  }
  testAdminNotice = ''
  let battleLevelsChanged = false
  await campaign((current) => {
    if (granting) return grantTestItem(current, String(values.get('item') ?? ''), number('test-quantity'))
    const next = setTestProgress(current, {
      level: number('test-level'), gold: number('test-gold'), supplies: number('test-supplies'),
      troops: Object.fromEntries(current.recruits.map(({ id }) => [id, number(`troop:${id}`)])),
    })
    battleLevelsChanged = next.hero.xp !== current.hero.xp || next.recruits.some((unit, index) => unit.level !== current.recruits[index]?.level)
    return next
  }, () => {
    restartTestBattle ||= battleLevelsChanged && testAdminReturn === 'battle'
    testAdminNotice = granting ? 'Item liberado e salvo.' : 'Alterações salvas.'
  })
}

function seed(): number {
  return crypto.getRandomValues(new Uint32Array(1))[0]!
}

function stopTimer(): void {
  window.clearTimeout(timer)
  timer = undefined
}

let tutorial = true
const skillsUsed = new Set<string>()

function enterBattle(serverBattle?: Battle): void {
  if (!profile) return
  stopTimer()
  attackImpact = undefined
  attackFinishing = false
  arena?.clear()
  stageFailed = false
  bossHud.clear()
  battle = serverBattle ?? startBattle(profile)
  const encounter = battle.attempt.encounter
  const dungeon = dungeonRewardQuote(profile, battle.attempt)
  if (!paceChosen) speed = dungeon ? (dungeon.first ? 1 : 2)
    : isZone(encounter) && profile.campaign.zones[encounter]?.clears ? 2 : 1
  selected = battle.skills[0]!.id
  skillsUsed.clear()
  overcharge = false
  battleLogOpen = false
  skillInfoOpen = false
  history = [`${profile.hero.name}: “${classes[profile.hero.classId].entranceLine}”`, 'Rodada 1. Escolha sua habilidade.']
  paused = false
  screen = 'battle'
}

async function createHero(): Promise<void> {
  if (busy) return
  if (account) {
    let created = false
    await accountSave(accountAction('create', { ...draft }), () => { created = true })
    if (created) begin('ruins')
    return
  }
  const next = newProfile(draft.name, draft.classId, draft.presentation)
  if (profile && !window.confirm('Iniciar uma nova campanha substitui o progresso atual. Continuar?')) return
  await save(() => startAttempt(next, 'ruins', seed()), () => {
    sky = { position: skySpawn, step: false, showBindings: false }
    enterBattle()
  })
}

function begin(encounter: EncounterId, options?: Parameters<typeof startAttempt>[3]): void {
  if (account) {
    void accountSave(accountAction('start', { encounter, challenge: options?.challenge, evacuation: options?.evacuation, signal: options?.signal, isolation: options?.isolation, floodgate: options?.floodgate, cisternCover: options?.cisternCover, frostAmbush: options?.frostAmbush,
      difficulty: options?.difficulty, tier: options?.tier, teamSize: encounter === 'nest' ? options?.teamSize : undefined }),
    (state) => { if (state.battle) enterBattle(state.battle) })
    return
  }
  void campaign((current) => startAttempt(current, encounter, seed(), options), () => enterBattle())
}

async function continueGame(): Promise<void> {
  if (!repository || busy) return
  busy = true
  try {
    profile = await repository.load()
  } catch (cause) {
    error = message(cause)
  } finally {
    busy = false
  }
  if (error) {
    render()
    return
  }
  if (profile?.pending) {
    if (pendingRevision(profile) !== balance.revision) {
      location.reload()
      return
    }
    enterBattle()
  } else if (profile?.completed.includes('ruins')) {
    if (profile.city.farm.since === null) {
      await campaign((current) => current, () => prepareBase())
      return
    }
    prepareBase()
  } else if (profile) {
    begin('ruins')
    return
  }
  render(true)
  if (screen === 'lobby' && profile && !roomInvite) lobby.resume(lobbyHeroFor(profile))
}

function prepareBase(): void {
  cityInspectorOpen = false
  screen = roomInvite ? 'lobby' : 'camp'
  if (roomInvite) {
    lobbyPosition = lobbySpawns[0]
    mapWalk.pose.direction = 1
  }
}

const mageCues: Record<string, Cue> = {
  spark: 'arcane-spark', rain: 'arcane-rain', renew: 'arcane-renew', chorus: 'arcane-chorus',
  thread: 'arcane-renew', dew: 'arcane-chorus', dawn: 'arcane-chorus', prism: 'arcane-spark', tear: 'arcane-void',
  'void-circle': 'arcane-void', 'void-pulse': 'arcane-void',
}

function record(events: readonly BattleEvent[]): void {
  history = [...history, ...events.map((event) => event.text)].slice(-30)
  for (const event of events) if (event.kind === 'action' && event.actor === 'hero' && event.spell) skillsUsed.add(event.spell)
  const spell = battle?.classId === 'mage' && events.find((event) => event.actor === 'hero' && event.spell)?.spell
  const cue = spell ? mageCues[spell] : undefined
  const warriorMove = events.find((event) => event.actor === 'hero' && event.kind === 'action' && (event.spell === 'strike' || event.spell === 'charge'))?.spell
  const archerMove = events.some((event) => event.actor === 'hero' && event.kind === 'action' && (event.spell === 'shot' || event.spell === 'barrage'))
  if (warriorMove) audio.play(warriorMove === 'charge' ? 'warrior-blast' : 'warrior-strike')
  else if (archerMove) audio.play('archer-impact', speed)
  else if (cue) audio.play(cue)
  else if (events.some((event) => event.kind === 'heal')) audio.play('heal')
  else if (events.some((event) => event.kind === 'damage')) audio.play('hit')
}

function saveResult(): void {
  if (!battle || (battle.phase !== 'defeat' && battle.phase !== 'victory')) return
  const { attempt, phase } = battle
  const score = battleScore(battle)
  if (account) {
    screen = 'result'
    audio.play(phase)
    render(true)
    return
  }
  void campaign((current) => {
    const now = Date.now()
    const { nominal, budget } = battleCreditTerms(current, attempt)
    const { dailyLoss, capacityLoss } = phase === 'victory' ? creditQuote(current, nominal, now, budget) : { dailyLoss: 0, capacityLoss: 0 }
    const result = settleAttempt(current, attempt, phase, now, score)
    earned = { gold: result.gold - current.gold, xp: result.hero.xp - current.hero.xp, dailyLoss, capacityLoss }
    return result
  }, () => {
    screen = 'result'
    audio.play(phase)
  })
}

function schedule(): void {
  stopTimer()
  if (paused || attackImpact || attackFinishing || screen !== 'battle' || !battle || battle.phase === 'player' || arrivalActive()) return
  const quick = skip || reducedMotion.matches
  const resultDelay = !quick && (battle.phase === 'victory' || battle.phase === 'defeat') ? bossHud.exitDelay : 0
  timer = window.setTimeout(() => {
    if (!battle || paused || screen !== 'battle') return
    if (battle.phase === 'victory' || battle.phase === 'defeat') {
      saveResult()
      return
    }
    const next = advanceBattle(battle)
    battle = next.state
    record(next.events)
    if (battle.phase === 'player' && battle.skills.some((skill) => skill.id === selected && skillBlocked(battle!, skill))) selected = battle.skills[0]!.id
    render(false, next.events)
    if (battle.phase === 'player' && document.activeElement === document.body) {
      view.querySelector<HTMLElement>('.skill[aria-pressed="true"]')?.focus({ preventScroll: true })
    }
    schedule()
  }, Math.max(resultDelay, (quick ? 45 : 410) / speed))
}

function presentTurn(next: ReturnType<typeof playerAction>): void {
  battle = next.state
  overcharge = false
  record(next.events)
  render(false, next.events)
  schedule()
}

function act(targetId: string): void {
  if (!battle || busy || paused || battle.phase !== 'player' || arrivalActive()) return
  if (account) {
    void accountSave(accountAction('turn', { attempt: battle.attempt.id, skill: selected, target: targetId, overcharge }), ({ battle: live, outcome }) => {
      const next = live ?? (outcome?.finalBattle && presentAccountBattle(outcome.finalBattle))
      if (!next) { screen = 'account'; return }
      battle = next
      overcharge = false
      if (!next.skills.some((skill) => skill.id === selected && !skillBlocked(next, skill))) selected = next.skills[0]!.id
      earned = { gold: outcome?.gold ?? 0, xp: outcome?.xp ?? 0, dailyLoss: outcome?.dailyLoss ?? 0, capacityLoss: outcome?.capacityLoss ?? 0 }
      record(outcome?.events ?? [])
      render(false, outcome?.events)
    })
    return
  }
  try {
    const spell = selected
    const next = playerAction(battle, spell, targetId, overcharge)
    const warrior = spell === 'strike' || spell === 'charge'
    if ((warrior || spell === 'shot' || spell === 'barrage' || spell === 'spark' || spell === 'rain') && profile && arena && !skip && !reducedMotion.matches) {
      const targetIds = next.events.find((event) => event.kind === 'action' && event.actor === 'hero' && event.spell === spell)?.targets
      const targets = battle.units.filter((unit) => targetIds?.includes(unit.id))
      const impact = () => {
        attackImpact = undefined
        presentTurn(next)
      }
      const finishBeforeNextAction = warrior || spell === 'rain' || spell === 'barrage'
      if (arena.playHeroAttack(spell, profile.hero.presentation, targets, speed, {
        impact,
        finish: finishBeforeNextAction ? () => {
          attackFinishing = false
          schedule()
        } : undefined,
        playCue: (cue) => audio.play(cue, cue.startsWith('archer-') ? speed : 1),
      })) {
        attackImpact = impact
        attackFinishing = finishBeforeNextAction
        battle = { ...battle, phase: 'resolution' }
        render()
        return
      }
    }
    presentTurn(next)
  } catch (cause) {
    error = message(cause)
    render()
  }
}

function selectSkill(skillId: string): void {
  if (!battle || paused || arrivalActive()) return
  const skill = battle.skills.find((entry) => entry.id === skillId)
  if (!skill || skillBlocked(battle, skill)) return
  if (selected !== skillId) overcharge = false
  selected = skillId
  audio.play('select')
  render()
}

function modifyRelicary(change: (bag: Relicary, owner: Profile) => Relicary, online: AccountAction, done?: () => void): void {
  void campaign((current) => {
    if (current.pending) throw new Error('Prepare as relíquias na base.')
    return { ...current, relicary: change(current.relicary, current) }
  }, done, online)
}

function presentForgeResult(text: string, celebration?: 'craft' | 'strengthen'): void {
  forgeStatus.textContent = ''
  requestAnimationFrame(() => {
    forgeStatus.textContent = text
    if (!celebration || (screen !== 'relicary' && screen !== 'forge')) return
    const result = view.querySelector<HTMLElement>(`[data-forge-achievement="${celebration}"]`)
    if (!result) return
    const details = result.closest('details')
    if (details) details.open = true
    result.scrollIntoView({ block: 'nearest' })
    result.classList.add('forge-celebrate')
  })
}

function clearMaterialHunt(): void {
  if (huntModes) {
    challenge = huntModes.challenge
    dungeonMode = huntModes.dungeonMode
  }
  huntModes = undefined
  materialHunt = undefined
  activeSource = undefined
}

function openMissions(): void {
  clearMaterialHunt()
  mapZone = undefined
  returnRecipe = undefined
  screen = 'missions'
}

function selectMaterialSource(source: MaterialSource | undefined): void {
  activeSource = source
  mapZone = source?.selection.encounter
  challenge = !!source?.selection.challenge
  if (source?.selection.difficulty) dungeonMode = source.selection.difficulty
}

function openWorkbench(tab: WorkbenchTab): void {
  if (screen !== 'forge') forgeReturn = screen === 'relicary' ? 'relicary' : 'camp'
  relicState.tab = tab
  relicState.quick = ''
  screen = 'forge'
}

function relicAction(action: string, value: string | undefined): boolean {
  const previousScreen = screen
  const item = profile && (screen === 'forge' ? workbenchPiece(profile, relicState.chosen) : relicSelection(profile, relicState.chosen, relicState.filter))
  switch (action) {
    case 'first-forge-bag':
    case 'relicary': {
      const guided = action === 'first-forge-bag'
      const chosen = guided && profile?.campaign.firstForge === 'supplied' ? firstForgePiece(profile)?.key : value
      if (guided) {
        if (!chosen || !profile) return true
        relicState.filter = reserveEquipBlock(profile.relicary, chosen) ? 'Reserva' : 'Tudo'
        relicState.bulk = false
      }
      relicFromSky = screen === 'sky'
      relicFromCamp = screen === 'camp'
      relicState.quick = ''
      if (chosen && profile?.relicary.relics.some(({ key }) => key === chosen)) {
        relicState.chosen = chosen
        relicState.smith = {}
      }
      screen = 'relicary'
      break
    }
    case 'relic-filter': {
      const next = filters.find((id) => id === value)
      if (next && next !== relicState.filter) {
        relicState.filter = next
        relicState.quick = ''
        relicState.chosen = ''
        relicState.smith = {}
      }
      break
    }
    case 'relic-select':
      if (screen === 'relicary' && profile && value) {
        relicState.chosen = value
        relicState.smith = {}
        relicState.quick = matchMedia('(pointer: coarse)').matches ? value : ''
        paintRelicSelection(view, profile, value, relicState.smith, relicState.quick)
      }
      return true
    case 'bag-dismiss':
    case 'bag-details':
      relicState.quick = ''
      view.querySelector<HTMLElement>('[data-bag-quick]')?.setAttribute('hidden', '')
      if (action === 'bag-details') document.getElementById('relic-details')?.scrollIntoView({ block: 'start' })
      else view.querySelector<HTMLElement>('.inventory-cell[aria-pressed="true"]')?.focus({ preventScroll: true })
      return true
    case 'bag-equip':
      if (screen === 'relicary' && item && item.key === value) {
        relicState.quick = ''
        void campaign((current) => equip(current, item.key), undefined, accountAction('equip', { key: item.key }))
      }
      return true
    case 'relic-bulk': relicState.bulk = !relicState.bulk; break
    case 'relic-forge':
      if (profile && item && reserveEquipBlock(profile.relicary, item.key)) {
        document.getElementById('relic-details')?.scrollIntoView({ block: 'start' })
        return true
      }
      if (item) relicState.chosen = item.key
      openWorkbench('upgrades')
      break
    case 'forge-tab':
      if (screen !== 'forge' || !value || !Object.hasOwn(workbenchTabs, value)) return true
      relicState.tab = value as WorkbenchTab
      break
    case 'forge-return':
      if (screen !== 'forge') return true
      screen = forgeReturn
      if (screen === 'camp') cityInspectorOpen = false
      break
    case 'forge-item':
      if (screen !== 'forge' || !profile || !value || workbenchPiece(profile, value)?.key !== value) return true
      relicState.chosen = value
      relicState.smith = {}
      break
    case 'smith-work': {
      const operation = smithingAction(value)
      if (operation && item) {
        relicState.smith = { mode: operation.kind }
        void campaign((current) => smithRelic(current, item.key, operation), undefined, accountAction('smith', { key: item.key, operation: value }))
      }
      return true
    }
    case 'relic-ask-dismantle':
      if (value === item?.key) relicState.smith = { dismantle: value }
      break
    case 'relic-cancel-dismantle':
      relicState.smith = {}
      break
    case 'relic-dismantle-one':
      if (value && value === relicState.smith.dismantle) modifyRelicary((bag) => dismantleRelic(bag, value), accountAction('dissolve', { key: value }), () => {
        relicState.smith = {}
        relicState.chosen = ''
      })
      return true
    case 'relic-ask-sale':
      if (value === item?.key) relicState.smith = { sale: value }
      break
    case 'relic-cancel-sale':
      relicState.smith = {}
      break
    case 'relic-sell': {
      const price = Number(value)
      if (item && relicState.smith.sale === item.key && Number.isSafeInteger(price) && price > 0) {
        void campaign((current) => sellRelic(current, item.key, price, Date.now()), () => {
          relicState.smith = {}
          relicState.chosen = ''
        }, accountAction('sell', { key: item.key }))
      }
      return true
    }
    case 'city-forge':
      if (screen !== 'camp') return true
      openWorkbench('recipes')
      break
    case 'first-forge-recipe':
      if (profile?.campaign.firstForge !== 'supplied') return true
      relicState.family = 1
      relicState.recipe = firstForgeModel
      openWorkbench('recipes')
      break
    case 'forge-recipes':
      openWorkbench('recipes')
      break
    case 'material-catalog':
      openWorkbench('materials')
      break
    case 'material-tier': {
      const tier = equipmentTier(Number(value))
      if (tier) relicState.workshop = { tier: tier.id, selected: '', message: '' }
      break
    }
    case 'material-inspect':
    case 'material-pick': {
      const material = familyMaterial(value)
      if (material) {
        relicState.workshop = { tier: material.tier, selected: material.id, message: '' }
        if (action === 'material-inspect') openWorkbench('materials')
      }
      break
    }
    case 'material-work': {
      const [id, operation] = (value ?? '').split(':')
      const task = materialActions.find((entry) => entry === operation)
      if (id && task) {
        let response = ''
        void campaign((current) => {
          const result = workMaterial(current, id, task)
          response = result.message
          return result.profile
        }, (outcome) => { relicState.workshop.message = outcome?.message ?? response }, accountAction('material', { item: id, action: task }))
      }
      return true
    }
    case 'forge-family': {
      const tier = equipmentTier(Number(value))
      if (tier) {
        relicState.family = tier.id
        relicState.recipe = undefined
        relicState.crafted = undefined
      }
      break
    }
    case 'forge-pick':
      if (screen === 'forge' && isRelicId(value)) relicState.recipe = value
      break
    case 'forge-reassemble':
    case 'forge-regional':
    case 'forge-signature':
    case 'forge-craft':
      if (isRelicId(value)) {
        relicState.crafted = undefined
        const method = action === 'forge-reassemble' ? 'fragments' : action === 'forge-regional' ? 'regional' : action === 'forge-signature' ? 'signature' : 'standard'
        let achievement: CraftAchievement | undefined
        const existing = new Set(profile?.relicary.relics.map(({ key }) => key))
        void campaign((current) => {
          const next = craftRelic(current, value, method)
          achievement = { item: next.relicary.relics.at(-1)!, method, quantity: next.relicary.relics.length - current.relicary.relics.length }
          return next
        }, (outcome) => {
          if (outcome) {
            const added = profile?.relicary.relics.filter(({ key, id }) => id === value && !existing.has(key)) ?? []
            if (!added.length) return
            achievement = { item: added.at(-1)!, method, quantity: added.length }
          }
          relicState.crafted = achievement
          presentForgeResult(`Fabricação concluída. ${relicSpec(value).name} foi para o Relicário.`, 'craft')
        }, accountAction('craft', { item: value, method }))
      }
      return true
    case 'relic-organize': modifyRelicary(organizeRelics, accountAction('organize')); return true
    case 'relic-dismantle': modifyRelicary(dismantleRelics, accountAction('bulk-dissolve'), () => { relicState.bulk = false }); return true
    case 'relic-expand': void campaign(expandRelicary, undefined, accountAction('expand-bag')); return true
    case 'unequip-slot':
      if (item && isGearSlot(value)) {
        void campaign((current) => unequip(current, value, item.key), undefined, accountAction('unequip', { key: item.key, slot: value }))
      }
      return true
    case 'equip-slot': if (item && (isGearSlot(value) || isTroop(value))) void campaign((current) => equip(current, item.key, value), undefined, accountAction('equip', { key: item.key, slot: value })); return true
    case 'relic-lock': if (item) modifyRelicary((bag) => lockRelic(bag, item.key), accountAction('lock', { key: item.key })); return true
    case 'relic-set-mark': {
      if (!item || (value !== 'original' && !isEquipmentSet(value))) return true
      const mark = value === 'original' ? undefined : value
      if (item.setMark === mark) return true
      relicState.smith.setMark = item.key
      modifyRelicary((bag, owner) => {
        if (!owner.completed.includes('ruins')) throw new Error('Conclua a primeira missão para aplicar um sigilo.')
        return markRelicSet(bag, item.key, mark)
      }, accountAction('set-mark', { key: item.key, mark: value }))
      return true
    }
    case 'relic-refine': {
      if (!item) return true
      const powerBefore = profile ? combatPowerFor(profile) : 0
      let result: Pick<ReturnType<typeof strengthenRelic>, 'success' | 'rank'> | undefined
      void campaign((current) => {
        const strengthened = strengthenRelic(current, item.key, () => seed() / 0x100000000)
        result = strengthened
        return strengthened.profile
      }, (outcome) => {
        if (outcome?.rank !== undefined) result = { rank: outcome.rank, success: outcome.success === true }
        if (!result || !profile) return
        const { rank, success } = result
        const feedback = success ? `Fortalecimento concluído. ${relicSpec(item.id).name} +${rank}.`
          : `A tentativa falhou. Seu equipamento continua +${rank} e a proteção contra azar aumentou.`
        const strengthening = { key: item.key, rank, success, feedback, powerDelta: success ? combatPowerFor(profile) - powerBefore : 0 }
        relicState.smith = { ...relicState.smith, strengthening }
        presentForgeResult(feedback, success ? 'strengthen' : undefined)
      }, accountAction('strengthen', { key: item.key }))
      return true
    }
    case 'relic-grade': if (item) modifyRelicary((bag) => gradeRelic(bag, item.key), accountAction('grade', { key: item.key })); return true
    case 'relic-attune': if (item && isEquipmentRate(value)) modifyRelicary((bag) => attuneRelic(bag, item.key, value), accountAction('attune', { key: item.key, rate: value })); return true
    case 'relic-evolve': {
      if (!item || !isRelicId(value)) return true
      relicState.smith.migration = { key: item.key, kind: 'evolution' }
      void campaign((current) => evolveEquipment(current, item.key, value), () => {
        relicState.smith.migration = { key: item.key, kind: 'evolution', feedback: 'Evolução de tier concluída.' }
      }, accountAction('evolve', { key: item.key, item: value }))
      return true
    }
    case 'relic-transfer': {
      if (!item || !value || value !== relicState.smith.transferTarget) return true
      void campaign((current) => transferEquipment(current, item.key, value), () => {
        relicState.smith.migration = { key: item.key, kind: 'transfer', feedback: 'Melhorias transferidas.' }
      }, accountAction('transfer', { key: item.key, target: value }))
      return true
    }
    case 'pin-place': if (item && isPin(value)) modifyRelicary((bag) => setPin(bag, item.key, value), accountAction('pin-place', { key: item.key, pin: value })); return true
    case 'pin-remove': if (item) modifyRelicary((bag) => removePin(bag, item.key, Number(value)), accountAction('pin-remove', { key: item.key, index: Number(value) })); return true
    case 'glyph-place':
    case 'glyph-remove': if (isGlyph(value)) modifyRelicary((bag) => toggleGlyph(bag, value, action === 'glyph-remove'), accountAction('glyph', { item: value, remove: action === 'glyph-remove' })); return true
    case 'lineage': if (isLineage(value)) modifyRelicary((bag) => chooseLineage(bag, value), accountAction('lineage', { lineage: value })); return true
    case 'mastery-train':
      if (profile && value && skillsByClass[profile.hero.classId].some((skill) => skill.id === value)) modifyRelicary((bag) => trainMastery(bag, value), accountAction('train-mastery', { skill: value }))
      return true
    case 'mastery-choose': {
      const [id, rank, path] = (value ?? '').split(':')
      if (id && (rank === '5' || rank === '10') && isPath(path)) modifyRelicary((bag) => chooseMastery(bag, id, rank === '5' ? 5 : 10, path), accountAction('choose-mastery', { skill: id, rank: Number(rank), path }))
      return true
    }
    default: return false
  }
  render(action === 'relicary' || screen !== previousScreen)
  if (action === 'forge-tab') view.querySelector('.workbench-nav')?.scrollIntoView({ block: 'nearest' })
  return true
}

root.addEventListener('input', (event) => {
  if (event.target instanceof HTMLInputElement && event.target.id === 'hero-name') draft.name = event.target.value
})

root.addEventListener('change', (event) => {
  if (!(event.target instanceof HTMLSelectElement) || busy) return
  if ((screen === 'relicary' || screen === 'forge') && event.target.id === 'relic-transfer') {
    relicState.smith.transferTarget = event.target.value
    const item = profile && (screen === 'forge' ? workbenchPiece(profile, relicState.chosen) : relicSelection(profile, relicState.chosen, relicState.filter))
    if (item) relicState.smith.migration = { key: item.key, kind: 'transfer' }
    render()
    return
  }
})

view.addEventListener('dblclick', (event) => {
  if (screen !== 'relicary' || !profile || busy || event.button !== 0 || !(event.target instanceof Element)) return
  const cell = event.target.closest<HTMLButtonElement>('.relic-cell[data-value]')
  const key = cell?.dataset.value
  if (!key) return
  if (reserveEquipBlock(profile.relicary, key)) {
    document.getElementById('relic-details')?.scrollIntoView({ block: 'start' })
    return
  }
  void campaign((current) => equip(current, key), undefined, accountAction('equip', { key }))
})

root.addEventListener('submit', (event) => {
  if (!(event.target instanceof HTMLFormElement)) return
  if (event.target.id === 'test-admin-progress' || event.target.id === 'test-admin-item') {
    event.preventDefault()
    void saveTestChanges(event.target)
    return
  }
  if (event.target.id === 'account-track') {
    event.preventDefault()
    const item = new FormData(event.target).get('item')
    if (screen === 'account' && isRelicId(item)) void accountOverviewAction(accountAction('track-item', { item }))
    return
  }
  if (event.target.id === 'lobby-join') {
    event.preventDefault()
    const room = new FormData(event.target).get('room')
    if (screen === 'lobby' && profile && typeof room === 'string') void lobby.open(lobbyHeroFor(profile), room)
    return
  }
  if (event.target.id === 'lobby-chat') {
    event.preventDefault()
    const input = event.target.querySelector<HTMLInputElement>('#lobby-message')!
    const text = input.value.trim()
    if (screen === 'lobby' && text && lobby.command({ action: 'chat', text })) input.value = ''
    return
  }
  if (event.target.id === 'lobby-activity-select') {
    event.preventDefault()
    const fields = new FormData(event.target)
    const selection = readLobbySelection({ mission: fields.get('mission'), difficulty: fields.get('difficulty') })
    if (screen === 'lobby' && selection) lobby.command({ action: 'select', selection })
    return
  }
  if (event.target.id !== 'create-hero') return
  event.preventDefault()
  void createHero().catch((cause: unknown) => {
    error = message(cause)
    render()
  })
})

root.addEventListener('click', (event) => {
  if (!(event.target instanceof Element)) return
  const button = event.target.closest<HTMLButtonElement>('button[data-action]')
  if (!button || button.disabled || button.getAttribute('aria-disabled') === 'true') return
  const { action, value } = button.dataset
  if (action === 'audio') {
    audio.toggle()
    renderAudio()
    return
  }
  audio.resumeBattleMusic()
  if (busy) return
  error = ''
  if (action && relicAction(action, value)) return
  switch (action) {
    case 'test-admin-open': void openTestAdmin(); return
    case 'test-admin-close':
      if (screen !== 'test-admin' || testAdminChecking) return
      screen = testAdminReturn
      if (screen === 'battle' && restartTestBattle) enterBattle()
      if (!testAdminAllowed) refreshTestAdminAccess()
      break
    case 'account-open': void openAccount(); return
    case 'account-create':
      if (!account || profile) return
      Object.assign(draft, { name: '', classId: 'warrior', presentation: 'masculine' })
      screen = 'create'
      break
    case 'account-play':
      if (!account || !profile) return
      if (profile.pending && battle) enterBattle(battle)
      else if (profile.completed.includes('ruins')) prepareBase()
      else { begin('ruins'); return }
      break
    case 'account-claim': if (value && screen === 'account') void accountOverviewAction(accountAction('coop-reward', { run: value })); return
    case 'account-exit':
    case 'title':
      if (account && screen === 'create') { void openAccount(); return }
      leaveAccount()
      stopTimer()
      screen = 'title'
      break
    case 'new':
      Object.assign(draft, { name: '', classId: 'warrior', presentation: 'masculine' })
      screen = 'create'
      break
    case 'continue': void continueGame(); return
    case 'class': {
      const classId = classIds.find((id) => id === value)
      if (classId) draft.classId = classId
      break
    }
    case 'presentation': if (value === 'masculine' || value === 'feminine') draft.presentation = value; break
    case 'gate': begin('gate'); return
    case 'drill': begin('drill'); return
    case 'leave-drill': {
      const attempt = battle?.attempt
      if (attempt?.encounter !== 'drill') return
      arena?.stopHeroAttack()
      attackImpact?.()
      stopTimer()
      void campaign((current) => settleAttempt(current, attempt, 'defeat'), () => { screen = 'camp' }, accountAction('abandon', { attempt: attempt.id }))
      return
    }
    case 'sky':
    case 'sky-vinculos':
      if (profile?.completed.includes('ruins')) {
        if (action === 'sky-vinculos') sky.showBindings = true
        screen = 'sky'
      }
      break
    case 'sky-move':
    case 'plaza-move':
    case 'lobby-move': {
      if (event.detail > 0) {
        const box = button.getBoundingClientRect()
        const surface = action === 'sky-move' ? 'sky' : action === 'plaza-move' ? 'plaza' : 'lobby'
        moveOnMap(surface, (event.clientX - box.left) / box.width, (event.clientY - box.top) / box.height)
      }
      return
    }
    case 'sky-step':
      if (screen === 'sky' && profile) {
        sky.step = !sky.step
        paintSky(view, sky, profileLook(profile), mapWalk.pose)
        audio.play('select')
      }
      return
    case 'sky-portal':
      if (screen !== 'sky' || !profile) return
      if (!skyPortalNear(sky.position)) {
        moveOnMap('sky', skyPortal.x, skyPortal.y)
        return
      }
      mapWalk.stop()
      if (!profile.completed.includes('gate')) { begin('gate'); return }
      openMissions()
      break
    case 'sky-bonds':
      if (screen === 'sky') sky.showBindings = !sky.showBindings
      break
    case 'sky-bind':
      if (screen === 'sky' && (value === 'release' || isBoundCurse(value))) void campaign((current) => bindCurse(current, value === 'release' ? null : value), undefined, accountAction('bind-curse', { curse: value === 'release' ? 'none' : value }))
      return
    case 'plaza': if (profile) screen = 'plaza'; break
    case 'plaza-join':
      if (profile) {
        mapWalk.stop()
        void plaza.join(lobbyHeroFor(profile))
      }
      return
    case 'plaza-leave': mapWalk.stop(); plaza.leave(); return
    case 'lobby':
      if (profile) {
        lobbyPosition = lobbySpawns[0]
        mapWalk.pose.direction = 1
        screen = 'lobby'
      }
      break
    case 'lobby-create':
      if (screen === 'lobby' && profile) void lobby.open(lobbyHeroFor(profile))
      return
    case 'lobby-ready': {
      const own = lobby.state.players.find(({ id }) => id === lobby.state.self)
      if (screen === 'lobby' && own) lobby.command({ action: 'ready', ready: !own.ready, version: lobby.state.activity.version })
      return
    }
    case 'lobby-transfer':
    case 'lobby-remove':
      if (screen === 'lobby' && value) lobby.command({ action: action === 'lobby-transfer' ? 'transfer' : 'remove', target: value })
      return
    case 'lobby-copy':
      if (screen === 'lobby') void copyLobbyCode(view, lobby.state.room)
      return
    case 'lobby-invite-copy':
      if (screen === 'lobby') void copyLobbyInvite(view, lobby.state.room)
      return
    case 'lobby-claim':
      if (screen === 'lobby' && value) void openAccount(value)
      return
    case 'lobby-emote':
      if (screen === 'lobby') lobby.command({ action: 'emote' })
      return
    case 'lobby-launch':
      if (screen === 'lobby') lobby.command({ action: 'launch', version: lobby.state.activity.version })
      return
    case 'lobby-seal':
      if (screen === 'lobby') channelLobbySeal()
      return
    case 'lobby-fight':
      if (screen === 'lobby' && isLobbyBossMove(value)) chooseLobbyBossMove(value)
      return
    case 'lobby-reset':
      if (screen === 'lobby' && lobby.state.activity.run) lobby.command({ action: 'reset', run: lobby.state.activity.run.id })
      return
    case 'lobby-leave':
      lobby.leave()
      return
    case 'mage-tree': if (profile?.hero.classId === 'mage') screen = 'mage'; break
    case 'mage-node': if (isMageNode(value)) mageNode = value; break
    case 'mage-train': void campaign((current) => trainMageNode(current, mageNode), undefined, accountAction('train-mage', { node: mageNode })); return
    case 'mage-slot': void campaign((current) => toggleMageSlot(current, mageNode), undefined, accountAction('slot-mage', { node: mageNode })); return
    case 'mage-reset': void campaign(resetMageTree, undefined, accountAction('reset-mage')); return
    case 'missions':
    case 'tier-missions':
      openMissions()
      break
    case 'map-zone':
      if (screen === 'missions' && isZone(value)) mapZone = value
      break
    case 'map-source': {
      if (screen !== 'missions' || !materialHunt || !profile) return
      const source = materialExpeditions(profile, materialHunt).find(({ key }) => key === value)
      if (source) selectMaterialSource(source)
      break
    }
    case 'forge-source':
      if (screen !== 'forge' || !profile || !isStock(value)) return
      openMissions()
      materialHunt = value
      huntModes = { challenge, dungeonMode }
      returnRecipe = button.closest<HTMLElement>('[data-forge-recipe]')?.dataset.forgeRecipe
      selectMaterialSource(materialExpeditions(profile, value)[0])
      break
    case 'forge-from-map':
      if (screen !== 'missions' || !materialHunt) return
      clearMaterialHunt()
      screen = 'forge'
      break
    case 'wardrobe': {
      wardrobeSlot = styleSlotsIds.find((slot) => slot === value) ?? wardrobeSlot
      screen = 'wardrobe'
      break
    }
    case 'style-slot': wardrobeSlot = styleSlotsIds.find((slot) => slot === value) ?? wardrobeSlot; break
    case 'style-look':
    case 'style-stats':
      if (isAppearance(value)) void campaign((current) => ({ ...current, wardrobe: wearAppearance(current.wardrobe, value, action === 'style-look' ? 'looks' : 'stats') }), undefined, accountAction('wear-style', { style: value, slot: action === 'style-look' ? 'looks' : 'stats' }))
      return
    case 'style-earn': if (isAppearance(value)) void campaign((current) => earnAppearance(current, value, Date.now()), undefined, accountAction('earn-style', { style: value })); return
    case 'season': void campaign((current) => openSeason(current, Date.now()), undefined, accountAction('season')); return
    case 'relay-contract':
      if (screen === 'events') begin('hollow', { challenge: true })
      return
    case 'events': receiptChecked = false; screen = 'events'; break
    case 'spin': void campaign((current) => spinAltar(current, Date.now(), seed() / 0x100000000), undefined, accountAction('spin')); return
    case 'login-claim': void campaign((current) => claimLogin(current, Date.now()), undefined, accountAction('login')); return
    case 'recharge': if (isPack(value)) {
      receiptChecked = false
      const receipt = `local-${seed()}-${seed()}-${seed()}`
      void campaign((current) => simulateRecharge(current, value, receipt, Date.now()))
    }
      return
    case 'recharge-replay': void campaign((current) => {
      const receipt = current.events.receipts.at(-1)
      return receipt ? simulateRecharge(current, 'sparks', receipt, Date.now()) : current
    }, () => { receiptChecked = true }); return
    case 'recharge-claim': void campaign((current) => claimRecharge(current, Number(value), Date.now())); return
    case 'challenge': challenge = !challenge; break
    case 'nest-size': partySize = Number(value); break
    case 'frost-ambush': begin('frostpath', { frostAmbush: true }); return
    case 'cistern-cover': begin('mothvault', { cisternCover: true }); return
    case 'gallery-floodgate': begin('drowned', { floodgate: true }); return
    case 'substation-isolation': begin('core', { isolation: true }); return
    case 'tunnel-signal': begin('hollow', { signal: true }); return
    case 'quarantine-rescue': begin('watch', { evacuation: true }); return
    case 'expedition': if (isZone(value)) begin(value, { challenge: screen === 'missions' && challenge, teamSize: partySize }); return
    case 'tier-expedition': begin(tierChallengeZone, { challenge: true, tier: Number(value) }); return
    case 'dungeon-mode':
      if (isDungeonDifficulty(value)) dungeonMode = value
      dungeonMessage = ''
      commissionTier = undefined
      break
    case 'dungeon-enter': {
      const route = dungeonRoute(Number(value))
      if (route) begin(route.zone, { tier: route.tier.id, difficulty: dungeonMode })
      return
    }
    case 'dungeon-exchange': {
      let message = ''
      void campaign((current) => {
        const result = exchangeDungeonSeal(current, Number(value))
        message = result.message
        return result.profile
      }, (outcome) => { dungeonMessage = outcome?.message ?? message; commissionTier = undefined }, accountAction('exchange-seals', { tier: Number(value) }))
      return
    }
    case 'pin-commission': {
      const [rawTier, item] = (value ?? '').split(':')
      if (screen !== 'missions' || !isRelicId(item)) return
      const tier = Number(rawTier)
      void campaign((current) => pinCommission(current, tier, dungeonMode, item), () => {
        commissionTier = tier
        dungeonMessage = `Acompanhando ${relicSpec(item).name}.`
      }, accountAction('pin-commission', { tier, difficulty: dungeonMode, item }))
      return
    }
    case 'clear-commission':
      void campaign((current) => ({ ...current, gearGoal: undefined }), undefined, accountAction('clear-commission'))
      return
    case 'show-commission': {
      const goal = profile?.gearGoal
      if (!goal) return
      openMissions()
      dungeonMode = goal.difficulty
      commissionTier = goal.tier
      dungeonMessage = ''
      break
    }
    case 'dungeon-commission': {
      const [tier, id] = (value ?? '').split(':')
      if (screen !== 'missions' || !isRelicId(id)) return
      void campaign((current) => fulfillCommission(current, Number(tier), dungeonMode, id), () => {
        commissionTier = Number(tier)
        dungeonMessage = `${relicSpec(id).name} foi para o Relicário.`
      }, accountAction('commission', { tier: Number(tier), item: id, difficulty: dungeonMode }))
      return
    }
    case 'dungeon-commissions':
      if (screen !== 'result' || !battle?.attempt.difficulty) return
      openMissions()
      commissionTier = battle.attempt.tier
      dungeonMode = commissionTier === 1 ? 'normal' : battle.attempt.difficulty
      dungeonMessage = ''
      break
    case 'sweep': if (isZone(value)) void campaign((current) => sweepZone(current, value, Date.now()), undefined, accountAction('sweep', { zone: value })); return
    case 'energy': void campaign((current) => redeemEnergy(current, Date.now()), undefined, accountAction('energy')); return
    case 'core': if (isLineage(value)) void campaign((current) => exchangeCore(current, value), undefined, accountAction('exchange-core', { lineage: value })); return
    case 'jura': overcharge = !overcharge; break
    case 'building':
      if (isBuildingId(value)) {
        building = value
        cityInspectorOpen = true
        formation = { notice: '' }
      }
      break
    case 'city-inspector-close':
      cityInspectorOpen = false
      formation = { notice: '' }
      break
    case 'formation-spot': {
      if (screen !== 'camp' || !cityInspectorOpen || building !== 'barracks' || !profile || profile.pending) return
      const slot = Number(value)
      const current = profile.recruits.find((unit) => unit.slot === slot)
      if (current) {
        formation = { recruit: current.id === formation.recruit ? undefined : current.id, notice: '' }
        break
      }
      const troop = formation.recruit
      if (troop) void campaign((profile) => moveRecruit(profile, troop, slot), () => {
        formation = { notice: `${troops[troop].name} reposicionado.` }
      }, accountAction('move', { troop, slot }))
      return
    }
    case 'combat-log': battleLogOpen = !battleLogOpen; break
    case 'combat-skill-info': skillInfoOpen = !skillInfoOpen; break
    case 'improve': if (isBuildingId(value)) void campaign((current) => improveBuilding(current, value, Date.now()), undefined, accountAction('improve', { building: value })); return
    case 'harvest': void campaign((current) => harvestFarm(current, Date.now()), undefined, accountAction('harvest')); return
    case 'train': if (isTroop(value)) void campaign((current) => trainRecruit(current, value), undefined, accountAction('train', { troop: value })); return
    case 'hire': if (isTroop(value)) void campaign((current) => hire(current, value), undefined, accountAction('hire', { troop: value })); return
    case 'tutorial-toggle': tutorial = !tutorial; break
    case 'equip-starter':
      if ((screen === 'result' || screen === 'camp') && profile && value && starterBrooch(profile)?.key === value) {
        void campaign((current) => equip(current, value), () => prepareBase(), accountAction('equip', { key: value }))
      }
      return
    case 'equip': if (value) void campaign((current) => equip(current, value), undefined, accountAction('equip', { key: value })); return
    case 'camp':
      if (screen === 'result') prepareBase()
      else { cityInspectorOpen = false; screen = 'camp' }
      break
    case 'return-from-defeat': screen = profile?.completed.includes('ruins') ? 'camp' : 'title'; break
    case 'retry': if (battle) begin(battle.attempt.encounter, battle.attempt); return
    case 'skill': if (value) selectSkill(value); return
    case 'target': if (value) act(value); return
    case 'save-result': saveResult(); return
    case 'speed': paceChosen = true; speed = speed === 1 ? 2 : 1; schedule(); break
    case 'skip':
      skip = !skip
      if (skip) {
        arena?.stopHeroAttack()
        if (attackImpact) { attackImpact(); return }
      }
      schedule()
      break
    case 'pause': paused = !paused; schedule(); break
    default: return
  }
  audio.play('select')
  const sameView = ['class', 'presentation', 'tutorial-toggle', 'speed', 'skip', 'pause', 'building', 'city-inspector-close', 'formation-spot', 'combat-log', 'combat-skill-info', 'jura', 'challenge', 'map-zone', 'map-source', 'nest-size', 'dungeon-mode', 'style-slot', 'mage-node', 'sky-bonds'].includes(action)
  render(!sameView)
  if (action === 'building' && cityInspectorOpen) {
    const inspector = view.querySelector<HTMLElement>('#building-title')
    inspector?.setAttribute('tabindex', '-1')
    inspector?.focus({ preventScroll: true })
    inspector?.scrollIntoView({ block: 'nearest' })
  }
  if (action === 'city-inspector-close') view.querySelector<HTMLElement>(`.city-marker[data-value="${building}"]`)?.focus()
  if (action === 'lobby' && screen === 'lobby' && profile) lobby.resume(lobbyHeroFor(profile))
  if (action === 'dungeon-commissions' || action === 'show-commission') document.getElementById(`dungeon-tier-${commissionTier}`)?.scrollIntoView({ block: 'start' })
  if (action === 'map-source' && activeSource) {
    const { selection } = activeSource
    const target = selection.difficulty ? `dungeon-tier-${selection.tier}`
      : selection.tier ? `tier-challenge-${selection.tier}` : 'map-location-title'
    const element = document.getElementById(target)
    if (element) {
      element.tabIndex = -1
      element.focus({ preventScroll: true })
      element.scrollIntoView({ block: 'nearest' })
    }
  }
  if (action === 'tier-missions') {
    const heading = document.getElementById('tier-challenge-title')
    heading?.setAttribute('tabindex', '-1')
    heading?.focus()
  }
  if (screen === 'sky' && sky.showBindings && (action === 'sky-bonds' || action === 'sky-vinculos')) {
    const heading = view.querySelector<HTMLElement>('#sky-bind-title')
    heading?.setAttribute('tabindex', '-1')
    heading?.focus({ preventScroll: true })
    heading?.scrollIntoView({ block: 'nearest' })
  }
})

document.addEventListener('keydown', (event) => {
  const key = event.key.toLowerCase()
  if (key === 'escape' && screen === 'relicary' && relicState.quick) {
    relicAction('bag-dismiss', undefined)
    event.preventDefault()
    return
  }
  if (key === 'escape' && !busy && screen === 'camp' && cityInspectorOpen) {
    const close = view.querySelector<HTMLButtonElement>('[data-action="city-inspector-close"]')
    if (formation.recruit) {
      formation = { notice: '' }
      render()
    } else close?.click()
    event.preventDefault()
    return
  }
  const modified = event.altKey || event.ctrlKey || event.metaKey
  if (screen === 'lobby') {
    if (busy || modified || document.activeElement?.closest(textControl)) {
      stopLobbyKeyboard()
    } else if (Object.hasOwn(mapDirections, key)) {
      event.preventDefault()
      if (!event.repeat) startLobbyKeyboard(key)
    } else if (key === 'y' && !event.repeat) {
      event.preventDefault()
      lobby.command({ action: 'emote' })
    } else if (key === 'e' && !event.repeat && lobby.state.activity.phase === 'active') {
      event.preventDefault()
      channelLobbySeal()
    } else if (!event.repeat && lobby.state.activity.run?.boss && /^[1-5]$/.test(key)) {
      event.preventDefault()
      const move = (Object.keys(lobbyBossMoves) as LobbyBossMove[]).find((id) => lobbyBossMoves[id].shortcut === key)
      if (move) chooseLobbyBossMove(move)
    } else if (key === 'enter' && lobby.state.phase === 'online') {
      const focusedButton = document.activeElement?.closest('button')
      if (!focusedButton || focusedButton.matches('[data-action="lobby-move"]')) {
        event.preventDefault()
        view.querySelector<HTMLInputElement>('#lobby-message')?.focus()
      }
    }
    return
  }
  if ((screen === 'sky' || screen === 'plaza') && !busy && !modified
      && !document.activeElement?.matches('input, textarea, select, [contenteditable]')) {
    const delta = Object.hasOwn(mapDirections, key) ? mapDirections[key] : undefined
    if (delta) {
      event.preventDefault()
      const position = mapPosition(screen)
      const stride = screen === 'sky' ? (sky.step ? 0.09 : 0.04) : 0.05
      moveOnMap(screen, position.x + delta[0] * stride, position.y + delta[1] * stride)
    }
    return
  }
  if (screen !== 'battle' || !battle || busy || paused || event.altKey || event.ctrlKey || event.metaKey) return
  if (!/^[1-9]$/.test(event.key)) return
  const skill = battle.skills[Number(event.key) - 1]
  if (skill) {
    event.preventDefault()
    selectSkill(skill.id)
  }
})

document.addEventListener('keyup', (event) => {
  const key = event.key.toLowerCase()
  if (!lobbyKeys.has(key)) return
  if (lobbyKeys.size === 1) stopLobbyKeyboard()
  else lobbyKeys.delete(key)
})
document.addEventListener('focusin', (event) => {
  if (event.target instanceof Element && event.target.closest(textControl)) stopLobbyKeyboard()
})
document.addEventListener('visibilitychange', () => {
  if (document.hidden) stopLobbyKeyboard()
})
window.addEventListener('blur', stopLobbyKeyboard)

function mountStage(): void {
  if (arena || stageLoading || stageFailed) return
  stageLoading = true
  void import('./game/stage').then(({ startStage }) => {
    if (screen !== 'battle') {
      stageLoading = false
      return
    }
    const game = startStage(stageHost)
    game.events.on('aurora:entry-step', () => audio.play('warrior-step'))
    game.events.on('aurora:entry-complete', () => {
      if (screen !== 'battle') return
      render()
      schedule()
    })
    game.events.once('aurora:ready', (scene: ArenaScene) => {
      arena = scene
      stageLoading = false
      if (screen === 'battle') {
        render()
        schedule()
      }
      else arena.scene.pause()
    })
  }).catch((cause: unknown) => {
    stageLoading = false
    stageFailed = true
    if (screen !== 'battle') return
    error = message(cause)
    render()
    schedule()
  })
}

reducedMotion.addEventListener('change', () => {
  if (screen !== 'battle') return
  render()
  schedule()
})

renderAudio()
try {
  repository = await SaveRepository.open()
  profile = await repository.load()
} catch (cause) {
  error = message(cause)
}
render()
refreshTestAdminAccess()
if (import.meta.env.MODE !== 'portable') {
  const studioLink = root.querySelector<HTMLElement>('[data-balance-studio]')!
  const updateStudioAccess = async () => {
    studioLink.hidden = true
    if (!navigator.onLine) return
    try {
      const response = await fetch(new URL('api/balance-studio/access', document.baseURI), { cache: 'no-store', redirect: 'error' })
      if (response.ok && (await response.json()).allowed === true && navigator.onLine) studioLink.hidden = false
    } catch { /* O Studio depende do servidor. */ }
  }
  void updateStudioAccess()
  window.addEventListener('online', updateStudioAccess)
  window.addEventListener('offline', updateStudioAccess)
}
window.addEventListener('online', refreshTestAdminAccess)
window.addEventListener('offline', refreshTestAdminAccess)

if (import.meta.env.PROD && import.meta.env.MODE !== 'portable' && 'serviceWorker' in navigator) {
  const workerUrl = new URL('service-worker.js', document.baseURI)
  void navigator.serviceWorker.register(workerUrl)
    .then(async (registration) => {
      // A hard reload can open the game without its existing worker controlling the page.
      if (registration.active && !navigator.serviceWorker.controller) await registration.update()
    })
    .catch(() => {
      // The online build remains playable when the host or browser disallows offline caching.
    })
}
