import { assetUrl } from '../assets'
import { heroArt } from '../content/classes'
import type { Unit } from '../domain/battle'
import { combatPowerFor } from '../domain/combat-power'
import { experienceFor } from '../domain/experience'
import { attributesFor, type Profile } from '../domain/profile'

const number = new Intl.NumberFormat('pt-BR')
const percentage = new Intl.NumberFormat('pt-BR', { style: 'percent', maximumFractionDigits: 1 })

function gauge(kind: 'life' | 'xp', label: string, description: string): string {
  return `<div class="player-gauge player-gauge-${kind}" data-gauge="${kind}" role="meter" aria-label="${description}">
    <i class="player-gauge-fill" aria-hidden="true"></i>
    <span aria-hidden="true">${label}</span><strong data-value aria-hidden="true"></strong>
  </div>`
}

export class PlayerHud {
  private readonly frame: HTMLElement
  private readonly portrait: HTMLImageElement
  private readonly name: HTMLElement
  private readonly level: HTMLElement
  private readonly power: HTMLElement
  private readonly life: HTMLElement
  private readonly xp: HTMLElement

  constructor(private readonly host: HTMLElement) {
    host.innerHTML = `<section class="player-hud" aria-label="Ficha do personagem">
      <div class="player-medallion">
        <div class="player-portrait"><img data-portrait alt=""></div>
        <img class="player-rim" src="${assetUrl('boss-medallion.webp')}" alt="">
        <div class="player-level"><span aria-hidden="true">NV</span><span class="visually-hidden">Nível </span><b data-level></b></div>
      </div>
      <div class="player-readouts">
        <p class="player-name" data-name></p>
        ${gauge('life', 'Vida', 'Vida do personagem')}
        ${gauge('xp', 'XP', 'Experiência do personagem')}
      </div>
      <dl class="player-power"><dt>Poder total</dt><dd data-power></dd></dl>
    </section>`
    this.frame = host.querySelector('.player-hud')!
    this.portrait = host.querySelector('[data-portrait]')!
    this.name = host.querySelector('[data-name]')!
    this.level = host.querySelector('[data-level]')!
    this.power = host.querySelector('[data-power]')!
    this.life = host.querySelector('[data-gauge="life"]')!
    this.xp = host.querySelector('[data-gauge="xp"]')!
  }

  paint(profile: Profile | null, combatant?: Pick<Unit, 'hp' | 'maxHp'>): void {
    this.host.hidden = !profile
    if (!profile) return
    const { name, classId, presentation, xp } = profile.hero
    const portrait = heroArt(classId, presentation)
    if (this.portrait.getAttribute('src') !== portrait) {
      this.portrait.src = portrait
      this.frame.dataset.hero = `${classId}-${presentation}`
    }
    const experience = experienceFor(xp)
    const attributes = attributesFor(profile)
    const maxHp = combatant?.maxHp ?? attributes.hp
    const hp = combatant?.hp ?? maxHp
    this.name.textContent = name
    this.level.textContent = number.format(experience.level)
    this.power.textContent = number.format(combatPowerFor(attributes))
    this.paintGauge(this.life, hp, maxHp)
    if (experience.atMax) this.paintGauge(this.xp, 1, 1, false, 'Nível máximo')
    else this.paintGauge(this.xp, experience.current, experience.required, true)
  }

  private paintGauge(gauge: HTMLElement, value: number, maximum: number, withPercent = false, label?: string): void {
    const fraction = Math.min(1, Math.max(0, value / maximum))
    const text = label ?? `${number.format(value)} / ${number.format(maximum)}${withPercent ? ` (${percentage.format(fraction)})` : ''}`
    gauge.style.setProperty('--fill-ratio', String(fraction))
    gauge.setAttribute('aria-valuemin', '0')
    gauge.setAttribute('aria-valuemax', String(maximum))
    gauge.setAttribute('aria-valuenow', String(value))
    gauge.setAttribute('aria-valuetext', text)
    gauge.querySelector<HTMLElement>('[data-value]')!.textContent = text
  }
}
