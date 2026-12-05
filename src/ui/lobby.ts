import { assetUrl } from '../assets'
import { baseName, lobbyName } from '../content/city'
import { heroArt } from '../content/classes'
import type { Profile } from '../domain/profile'
import type { WalkPose } from '../game/map-walk'
import { lobbySpawns, type Position } from '../game/plaza-ground'
import { safe } from './html'
import { poseMapHero, positionMapActor } from './map-avatar'

export function lobbyView(hero: Profile['hero']): string {
  const background = new URL(assetUrl('santuario-de-selamento.webp'), document.baseURI).href
  return `<section class="view-width base-screen lobby-screen" aria-labelledby="lobby-title">
    <button class="back" data-action="camp">← &nbsp; ${baseName}</button>
    <header class="base-head"><h1 id="lobby-title">${lobbyName}</h1></header>
    <div class="lobby-layout">
      <div class="plaza-map lobby-map panel" style="--lobby-art:url('${background}')">
        <button class="plaza-ground" data-action="lobby-move" aria-label="Mover no santuário" aria-describedby="lobby-controls"></button>
        <div class="lobby-portal-glow" aria-hidden="true"></div>
        ${lobbySpawns.map(({ x, y }, index) => `<span class="lobby-spawn" data-lobby-spawn="${index + 1}" aria-hidden="true"
          style="left:${x * 100}%;top:${y * 100}%"></span>`).join('')}
        <span class="plaza-avatar lobby-hero self" data-lobby-hero aria-hidden="true">
          <strong>${safe(hero.name)}</strong><img src="${heroArt(hero.classId, hero.presentation)}" alt="">
        </span>
      </div>
      <aside class="panel lobby-guide" aria-labelledby="lobby-portal-title">
        <div class="lobby-portal-status">
          <i aria-hidden="true"></i>
          <div><h2 id="lobby-portal-title">Portal Ritual</h2><p>Selado</p></div>
        </div>
        <p id="lobby-controls">Clique ou toque no piso. No teclado, mantenha WASD ou as setas pressionadas para caminhar.</p>
      </aside>
    </div>
  </section>`
}

export function paintLobby(view: HTMLElement, hero: Profile['hero'], position: Position, pose: WalkPose): void {
  const actor = view.querySelector<HTMLElement>('[data-lobby-hero]')!
  positionMapActor(actor, position)
  poseMapHero(actor, hero, pose)
}
