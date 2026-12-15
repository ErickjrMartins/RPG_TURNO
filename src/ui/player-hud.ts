import { assetUrl } from '../assets'
import { heroVisualArt, profileLook } from '../game/hero-appearance'
import type { Battle } from '../domain/battle'
import { combatPowerFor, temporaryPowerFor } from '../domain/combat-power'
import { experienceFor } from '../domain/experience'
import { attributesFor, type Profile } from '../domain/profile'

const number = new Intl.NumberFormat('pt-BR')
const signedNumber = new Intl.NumberFormat('pt-BR', { signDisplay: 'always' })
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
  private readonly temporaryLabel: HTMLElement
  private readonly temporaryPower: HTMLElement
  private readonly life: HTMLElement
  private readonly xp: HTMLElement
  private readonly levelNotice: HTMLElement
  private previous?: { level: number; power: number }

  constructor(private readonly host: HTMLElement, private readonly reducedMotion: MediaQueryList) {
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
      <dl class="player-power"><dt title="Poder permanente da ficha">Poder total</dt><dd data-power></dd>
        <dt class="visually-hidden" data-temporary-label hidden>Poder temporário em combate</dt><dd class="player-power-temporary" data-temporary-power hidden></dd>
      </dl>
      <p class="visually-hidden" role="status" data-level-notice></p>
    </section>`
    this.frame = host.querySelector('.player-hud')!
    this.portrait = host.querySelector('[data-portrait]')!
    this.name = host.querySelector('[data-name]')!
    this.level = host.querySelector('[data-level]')!
    this.power = host.querySelector('[data-power]')!
    this.temporaryLabel = host.querySelector('[data-temporary-label]')!
    this.temporaryPower = host.querySelector('[data-temporary-power]')!
    this.life = host.querySelector('[data-gauge="life"]')!
    this.xp = host.querySelector('[data-gauge="xp"]')!
    this.levelNotice = host.querySelector('[data-level-notice]')!
  }

  paint(profile: Profile | null, battle?: Battle): void {
    this.host.hidden = !profile
    if (!profile) {
      this.previous = undefined
      this.levelNotice.textContent = ''
      return
    }
    const { name, classId, presentation, xp } = profile.hero
    const portrait = heroVisualArt(profileLook(profile))
    if (this.portrait.getAttribute('src') !== portrait) {
      this.portrait.src = portrait
      this.frame.dataset.hero = `${classId}-${presentation}`
    }
    const experience = experienceFor(xp)
    const attributes = attributesFor(profile)
    const combatant = battle?.units.find(({ id }) => id === 'hero')
    const maxHp = combatant?.maxHp ?? attributes.hp
    const hp = combatant?.hp ?? maxHp
    this.name.textContent = name
    this.level.textContent = number.format(experience.level)
    const power = combatPowerFor(profile, attributes)
    const temporary = battle && combatant ? temporaryPowerFor(battle, combatant, classId) : 0
    this.power.textContent = number.format(power)
    this.power.dataset.power = String(power)
    this.temporaryPower.hidden = temporary === 0
    this.temporaryLabel.hidden = temporary === 0
    this.temporaryPower.dataset.temporaryPower = String(temporary)
    this.temporaryPower.dataset.direction = temporary > 0 ? 'gain' : 'loss'
    this.temporaryPower.textContent = temporary ? `Temporário ${signedNumber.format(temporary)}` : ''
    this.paintGauge(this.life, hp, maxHp)
    if (experience.atMax) this.paintGauge(this.xp, 1, 1, false, 'Nível máximo')
    else this.paintGauge(this.xp, experience.current, experience.required, true)
    const previous = this.previous
    this.previous = { level: experience.level, power }
    if (!previous) return
    if (experience.level > previous.level) {
      this.levelNotice.textContent = `Você alcançou o nível ${number.format(experience.level)}.`
      this.pulse(this.level.parentElement!, '#ffcf81')
    }
    if (power !== previous.power) this.pulse(this.power, power > previous.power ? '#ffd18c' : '#f0a5b4')
  }

  private pulse(element: HTMLElement, color: string): void {
    if (this.reducedMotion.matches) return
    element.getAnimations().forEach((animation) => animation.cancel())
    element.animate([{ color, transform: 'scale(1.12)', filter: 'brightness(1.5)' }, { transform: 'none', filter: 'none' }],
      { duration: 650, easing: 'ease-out' })
  }

  private paintGauge(gauge: HTMLElement, value: number, maximum: number, withPercent = false, label?: string): void {
    const fraction = Math.min(1, Math.max(0, value / maximum))
    const text = label ?? `${number.format(value)} / ${number.format(maximum)}${withPercent ? ` (${percentage.format(fraction)})` : ''}`
    if (gauge.getAttribute('aria-valuenow') === String(value) && gauge.getAttribute('aria-valuemax') === String(maximum)
      && gauge.getAttribute('aria-valuetext') === text) return
    gauge.style.setProperty('--fill-ratio', String(fraction))
    gauge.setAttribute('aria-valuemin', '0')
    gauge.setAttribute('aria-valuemax', String(maximum))
    gauge.setAttribute('aria-valuenow', String(value))
    gauge.setAttribute('aria-valuetext', text)
    gauge.querySelector<HTMLElement>('[data-value]')!.textContent = text
  }
}
