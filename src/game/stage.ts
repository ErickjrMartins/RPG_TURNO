import Phaser from 'phaser'
import { combatantArt } from '../assets'
import { appearance, type AppearanceId, type StyleSlot } from '../content/wardrobe'
import { classIds, heroArt, type Presentation } from '../content/classes'
import { boundCurseIds } from '../content/bindings'
import { coreArt, monsterIds } from '../content/monsters'
import type { BattleEvent, Unit } from '../domain/battle'
import type { Hero } from '../domain/profile'
import { animateArcherAttack, archerAttackFrame, archerAttacks, archerAttackTexture, type ArcherAttack, type ArcherCue } from './archer-attacks'
import { arenaEntry, drawEntrySignature, entryPose, prepareEntryTexture, type ArenaEntry } from './arena-entry'
import { heroRestFacesLeft, walkArt, walkAtlas, walkTexture } from './hero-walk'
import { heroOutfit, type HeroLook, type LoadedOutfit } from './hero-appearance'
import { outfitCell } from '../content/equipment-outfits'
import type { AttackPlayback } from './attack-playback'
import { idleFrames, prepareIdleTexture } from './idle-motion'
import { mageCastFrame, mageCasts, mageCastTexture } from './mage-cast'
import { animateMageSpell } from './mage-effects'
import { animateMageRain } from './mage-rain'
import { animateMageSpark } from './mage-spark'
import { animateWarriorAttack, warriorMotionFrame, warriorMotionTexture, type WarriorAttack, type WarriorCue } from './warrior-strike'
import { arenaCamera, arenaHeight, arenaWidth, pointFor } from './layout'

const contactShadowOffset = 2
const extraActors = ['bowman', 'crawler', 'wisp', 'warden', 'sentry', ...monsterIds, ...coreArt, ...boundCurseIds] as const

export class BootScene extends Phaser.Scene {
  constructor() {
    super('boot')
  }

  preload(): void {
    for (const id of classIds) {
      for (const form of ['masculine', 'feminine'] as const) {
        this.load.image(`${id}-${form}`, heroArt(id, form))
        this.load.spritesheet(walkTexture(`${id}-${form}`), walkArt(id, form), walkAtlas)
      }
    }
    for (const key of extraActors) {
      this.load.image(key, combatantArt(key))
    }
    for (const form of ['masculine', 'feminine'] as const) {
      for (const spell of archerAttacks) {
        const key = archerAttackTexture(spell, form)
        this.load.spritesheet(key, combatantArt(`${key}-frames`), archerAttackFrame)
      }
      for (const spell of mageCasts) {
        const key = mageCastTexture(spell, form)
        const suffix = form === 'feminine' ? 'refined' : 'cast'
        this.load.spritesheet(key, combatantArt(`${key}-${suffix}`), mageCastFrame)
      }
      const motion = warriorMotionTexture(form)
      const suffix = form === 'masculine' ? 'refined' : 'motion'
      this.load.spritesheet(motion, combatantArt(`${motion}-${suffix}`), warriorMotionFrame)
    }
  }

  create(): void {
    this.scene.start('arena')
  }
}

interface Actor {
  sprite: Phaser.GameObjects.Image
  shadow: Phaser.GameObjects.Ellipse
  clothes?: Phaser.GameObjects.Graphics
  wardrobeOrigin: { x: number; y: number }
  relocation?: Phaser.Tweens.Tween
  art: string
  outfit?: LoadedOutfit
  restFlip: boolean
  scale: number
  width: number
  height: number
  phase: number
  alive: boolean
  busyUntil: number
  idle?: string | null
  entry?: ArenaEntry
  stride?: string
  signature?: Phaser.GameObjects.Graphics
}

export type AnimatedAttack = WarriorAttack | ArcherAttack | 'spark' | 'rain'

interface AttackCallbacks {
  impact(): void
  finish?(): void
  playCue?(cue: WarriorCue | ArcherCue): void
}

export class ArenaScene extends Phaser.Scene {
  private readonly actors = new Map<string, Actor>()
  private run: number | undefined
  private previousUnits: readonly Unit[] = []
  private attack: { spell: AnimatedAttack; playback: AttackPlayback } | undefined
  private motionTime = 0
  private idleEnabled = false
  private entrySpeed = 1

  constructor() {
    super('arena')
  }

  create(): void {
    this.game.events.emit('aurora:ready', this)
  }

  get entering(): boolean {
    for (const actor of this.actors.values()) if (actor.entry) return true
    return false
  }

  get heroEntering(): boolean {
    return !!this.actors.get('hero')?.entry
  }

  clear(): void {
    this.stopHeroAttack()
    this.tweens.killAll()
    this.children.removeAll(true)
    this.actors.clear()
    this.run = undefined
    this.previousUnits = []
    this.motionTime = 0
    this.idleEnabled = false
  }

  playHeroAttack(spell: AnimatedAttack, form: Presentation, targets: readonly Unit[], speed: number, callbacks: AttackCallbacks): boolean {
    const hero = this.actors.get('hero')
    const warrior = spell === 'strike' || spell === 'charge'
    const archer = spell === 'shot' || spell === 'barrage'
    const texture = warrior ? warriorMotionTexture(form) : archer ? archerAttackTexture(spell, form) : mageCastTexture(spell, form)
    const target = targets[0]
    const costume = hero?.outfit && `${hero.outfit.key}:${warrior ? 'warrior' : spell}`
    if (!hero || this.entering || !target || !this.textures.exists(costume ?? texture)) return false
    this.stopHeroAttack()
    this.restoreIdleBase(hero)
    const { impact, finish, playCue } = callbacks
    const finished = () => { this.attack = undefined; finish?.() }
    const playback = warrior ? animateWarriorAttack(this, hero, spell, form, target, speed, impact, finished, playCue, costume)
      : spell === 'rain' ? animateMageRain(this, hero.sprite, form, targets, speed, impact, finished, costume)
      : archer ? animateArcherAttack(this, hero.sprite, spell, form, target, speed, impact, finished, playCue, costume)
      : animateMageSpark(this, hero.sprite, form, target, speed, impact, finished, costume)
    this.attack = { spell, playback }
    return true
  }

  stopHeroAttack(): void {
    this.attack?.playback.cancel()
  }

  private restoreIdleBase(actor: Actor): void {
    if (actor.sprite.texture.key !== actor.art) actor.sprite.setTexture(actor.art)
    actor.sprite.setScale(actor.scale).setFlipX(actor.restFlip)
  }

  private installOutfit(outfit: LoadedOutfit): string {
    const side = `${outfit.key}:side`
    if (this.textures.exists(side)) return side
    for (const [part, image] of outfit.images) {
      if (part === 'front' || part === 'back' || part === 'walkFront' || part === 'walkBack' || part === 'selection') continue
      const key = `${outfit.key}:${part}`
      if (part === 'side' || part === 'attack') this.textures.addImage(key, image)
      else this.textures.addSpriteSheet(part === 'walk' ? walkTexture(side) : key, image, { frameWidth: outfitCell, frameHeight: outfitCell })
    }
    return side
  }

  private finishEntry(actor: Actor, entry: ArenaEntry): void {
    const { x, y } = entry.home
    actor.entry = undefined
    actor.stride = undefined
    actor.signature?.destroy()
    actor.signature = undefined
    this.restoreIdleBase(actor)
    actor.sprite.setPosition(x, y).setRotation(0).setDepth(y).setAlpha(actor.alive ? 1 : 0.24)
    actor.shadow.setPosition(x, y - contactShadowOffset).setScale(1).setDepth(y - 1).setAlpha(actor.alive ? 1 : 0.32)
    actor.clothes?.setPosition(0, 0).setScale(1).setDepth(y + 1).setAlpha(actor.alive ? 1 : 0.25)
  }

  private poseEntry(actor: Actor, entry: ArenaEntry): void {
    const pose = entryPose(entry)
    if (pose.complete) {
      this.finishEntry(actor, entry)
      return
    }
    if (pose.opacity > 0 && actor.stride) {
      if (actor.sprite.texture.key !== actor.stride) actor.sprite.setTexture(actor.stride, pose.frame)
      else if (Number(actor.sprite.frame.name) !== pose.frame) actor.sprite.setFrame(pose.frame)
      if (actor.stride === walkTexture(actor.art)) actor.sprite.setFlipX(entry.direction < 0)
    }
    actor.sprite.setPosition(pose.x, pose.y).setRotation(pose.tilt).setDepth(pose.groundY).setAlpha(pose.opacity)
      .setDisplaySize(actor.width * pose.scale, actor.height * pose.scale)
    actor.shadow.setPosition(pose.x, pose.groundY - contactShadowOffset * pose.scale).setScale(pose.scale)
      .setDepth(pose.groundY - 1).setAlpha(pose.opacity)
    actor.clothes?.setPosition(pose.x - entry.home.x * pose.scale, pose.y - entry.home.y * pose.scale)
      .setScale(pose.scale).setDepth(pose.groundY + 1).setAlpha(pose.opacity)
    if ((entry.heroClass || entry.boss) && pose.signature > 0) {
      actor.signature ??= this.add.graphics()
      actor.signature.setDepth(pose.groundY + 2)
      drawEntrySignature(actor.signature, entry.heroClass ?? 'boss', pose.x, pose.groundY, actor.height * pose.scale, pose.signature)
    }
    if (pose.step > entry.step && entry.audible && pose.x > 0 && pose.x < arenaWidth) this.game.events.emit('aurora:entry-step')
    entry.step = pose.step
  }

  update(_time: number, delta: number): void {
    if (!this.idleEnabled) return
    const elapsed = Math.min(delta, 50)
    this.motionTime += elapsed
    const entering = this.entering
    for (const [id, actor] of this.actors) {
      if (actor.entry) {
        actor.entry.elapsed += elapsed * this.entrySpeed
        this.poseEntry(actor, actor.entry)
        continue
      }
      if (!actor.alive || actor.busyUntil > this.motionTime || (id === 'hero' && this.attack)) continue
      if (actor.idle === undefined) actor.idle = prepareIdleTexture(this, actor.art) ?? null
      const cycle = this.motionTime / 3000 + actor.phase
      const breath = Math.sin(cycle * Math.PI * 2)
      if (actor.idle) {
        const frame = Math.floor(((cycle * 0.84 + 0.16) % 1) * idleFrames)
        if (actor.sprite.texture.key !== actor.idle) actor.sprite.setTexture(actor.idle, frame)
        else if (Number(actor.sprite.frame.name) !== frame) actor.sprite.setFrame(frame)
      } else if (actor.sprite.texture.key !== actor.art) this.restoreIdleBase(actor)
      actor.sprite.setDisplaySize(actor.width * (1 + breath * 0.008), actor.height * (1 + breath * 0.015))
    }
    if (entering && !this.entering) this.game.events.emit('aurora:entry-complete')
  }

  show(run: number, hero: Hero & HeroLook, looks: Partial<Record<StyleSlot, AppearanceId>>, units: readonly Unit[], events: readonly BattleEvent[], animate: boolean, speed: number, paused: boolean): void {
    const initial = run !== this.run
    if (initial) {
      this.clear()
      this.run = run
    }
    this.idleEnabled = animate && !paused
    this.entrySpeed = speed
    this.attack?.playback.adjust(speed, paused)
    const outfit = heroOutfit(hero)
    const heroTexture = outfit ? this.installOutfit(outfit) : `${hero.classId}-${hero.presentation}`
    const heroFlip = !outfit && heroRestFacesLeft(hero.classId, hero.presentation)
    for (const [id, entry] of this.actors) {
      if (units.some((unit) => unit.id === id)) continue
      entry.relocation?.stop()
      entry.sprite.destroy()
      entry.shadow.destroy()
      entry.clothes?.destroy()
      entry.signature?.destroy()
      this.actors.delete(id)
    }
    for (const unit of units) {
      const point = pointFor(unit)
      const front = unit.slot < 3
      let entry = this.actors.get(unit.id)
      if (unit.art === 'hero' && entry && entry.art !== heroTexture && !this.attack && !entry.entry && !entry.relocation) {
        entry.art = heroTexture
        entry.outfit = outfit
        entry.restFlip = heroFlip
        entry.idle = undefined
        entry.sprite.setTexture(heroTexture)
        entry.scale = entry.height / entry.sprite.height
        entry.width = entry.sprite.width * entry.scale
        this.restoreIdleBase(entry)
      }
      if (!entry) {
        const texture = unit.art === 'hero' ? heroTexture : unit.art
        const size = unit.boss ? 218 : unit.art === 'hero' ? 195 : unit.art === 'crawler' ? 135 : unit.bindingRank ? 112 : front ? 160 : 148
        const restFlip = unit.art === 'hero' && heroFlip
        const sprite = this.add.image(point.x, point.y, texture).setOrigin(0.5, 1).setDepth(point.y).setFlipX(restFlip)
        const scale = size * arenaCamera.actorScale / sprite.height
        sprite.setScale(scale)
        const shadow = this.add.ellipse(point.x, point.y - contactShadowOffset,
          Math.min(size * 0.52, sprite.displayWidth), size * 0.10, 0x101115, 0.64).setDepth(point.y - 1)
        const clothes = unit.id === 'hero' ? this.heroLook(point.x, point.y, looks) : undefined
        entry = { sprite, shadow, clothes, wardrobeOrigin: point, art: texture, outfit: unit.art === 'hero' ? outfit : undefined, restFlip, scale, width: sprite.displayWidth, height: sprite.displayHeight,
          phase: ((unit.slot * 3 + (unit.team === 'allies' ? 0 : 7)) % 19) / 19, alive: unit.hp > 0, busyUntil: 0 }
        this.actors.set(unit.id, entry)
        if (animate && entry.alive && (initial || events.some((event) => event.kind === 'summon' && event.target === unit.id))) {
          entry.entry = arenaEntry(unit, entry.width, initial, unit.id === 'hero' ? hero.classId : undefined)
          const footage = walkTexture(texture)
          entry.stride = unit.art === 'hero' && this.textures.exists(footage) ? footage : prepareEntryTexture(this, texture)
        }
      }
      entry.alive = unit.hp > 0
      if (entry.entry && (!animate || !entry.alive)) this.finishEntry(entry, entry.entry)
      if (entry.entry) {
        this.poseEntry(entry, entry.entry)
        continue
      }
      const previous = this.previousUnits.find(({ id }) => id === unit.id)
      if (previous?.slot !== undefined && previous.slot !== unit.slot) {
        this.relocate(entry, point, animate && !paused && entry.alive, speed)
      } else if (entry.relocation && (!animate || paused || !entry.alive)) {
        this.relocate(entry, point, false, speed)
      }
      if ((!animate || !entry.alive) && !(unit.id === 'hero' && this.attack)) this.restoreIdleBase(entry)
      entry.sprite.setAlpha(unit.hp > 0 ? 1 : 0.24)
      entry.shadow.setAlpha(unit.hp > 0 ? 1 : 0.32)
      entry.clothes?.setAlpha(unit.hp > 0 ? 1 : 0.25)
    }
    const effectUnits = [...units, ...this.previousUnits.filter((previous) => !units.some((unit) => unit.id === previous.id))]
    this.previousUnits = units
    if (!animate) return
    for (const event of events) {
      const target = effectUnits.find((unit) => unit.id === event.target)
      const customAttack = this.attack && event.actor === 'hero' && event.spell === this.attack.spell
      if (event.kind === 'action' && event.actor && !customAttack) {
        const entry = this.actors.get(event.actor)
        if (entry) {
          entry.busyUntil = this.motionTime + 330 / speed
          this.restoreIdleBase(entry)
          if (entry.outfit) entry.sprite.setTexture(`${entry.outfit.key}:attack`)
        }
      }
      if (event.visual && !customAttack) this.skillEffect(hero, effectUnits, event, speed)
      if (!customAttack && event.kind === 'action' && event.visual === 'slash' && target && event.actor !== target.id) {
        const actor = units.find((unit) => unit.id === event.actor)
        const entry = actor && this.actors.get(actor.id)
        if (actor && entry) {
          const home = pointFor(actor)
          const direction = actor.team === 'allies' ? 1 : -1
          this.tweens.killTweensOf(entry.sprite)
          entry.sprite.setX(home.x)
          entry.shadow.setX(home.x)
          this.tweens.add({ targets: [entry.sprite, entry.shadow], x: home.x + 22 * direction, duration: 104 / speed, yoyo: true, ease: 'Sine.Out' })
        }
      }
      if (target && (event.kind === 'damage' || event.kind === 'heal')) {
        const point = pointFor(target)
        const healed = event.kind === 'heal'
        const color = healed ? '#c4f4b1' : '#ffe0a1'
        const label = this.add.text(point.x, point.y - 109, `${healed ? '+' : '−'}${event.amount ?? 0}`, {
          fontFamily: 'Georgia', fontStyle: 'bold', fontSize: '28px', color, stroke: '#241d20', strokeThickness: 5,
        }).setOrigin(0.5).setDepth(900)
        this.tweens.add({ targets: label, y: label.y - 48, alpha: 0, duration: 600 / speed, ease: 'Cubic.Out', onComplete: () => label.destroy() })
      }
    }
  }
  private relocate(actor: Actor, point: { x: number; y: number }, animate: boolean, speed: number): void {
    this.tweens.killTweensOf([actor.sprite, actor.shadow])
    actor.relocation = undefined
    const anchor = () => {
      const { x, y } = actor.sprite
      actor.sprite.setDepth(y)
      actor.shadow.setPosition(x, y - contactShadowOffset).setDepth(y - 1)
      actor.clothes?.setPosition(x - actor.wardrobeOrigin.x, y - actor.wardrobeOrigin.y).setDepth(y + 1)
    }
    if (animate) {
      actor.relocation = this.tweens.add({ targets: actor.sprite, ...point, duration: 210 / speed, ease: 'Cubic.Out',
        onUpdate: anchor, onComplete: () => { anchor(); actor.relocation = undefined } })
      return
    }
    actor.sprite.setPosition(point.x, point.y)
    anchor()
  }

  private heroLook(x: number, y: number, looks: Partial<Record<StyleSlot, AppearanceId>>): Phaser.GameObjects.Graphics {
    const model = this.add.graphics().setDepth(y + 1)
    const tint = (id: AppearanceId) => Number.parseInt(appearance(id).color.slice(1), 16)
    if (looks.aura) {
      model.lineStyle(3, tint(looks.aura), 0.86)
      model.strokeEllipse(x, y - 5, 102, 28)
      model.strokeEllipse(x, y - 5, 83, 21)
    }
    if (looks.mantle) {
      model.fillStyle(tint(looks.mantle), 0.57)
      model.fillTriangle(x - 12, y - 112, x - 26, y - 19, x - 49, y - 31)
    }
    if (looks.mask) {
      model.fillStyle(tint(looks.mask), 0.9)
      model.fillCircle(x + 6, y - 135, 7)
    }
    if (looks.projection) {
      model.lineStyle(3, tint(looks.projection), 0.93)
      model.lineBetween(x + 29, y - 91, x + 53, y - 36)
      model.strokeCircle(x + 29, y - 91, 8)
    }
    return model
  }

  private skillEffect(hero: Hero, units: readonly Unit[], event: BattleEvent, speed: number): void {
    const targeted = units.filter((entry) => event.targets?.includes(entry.id))
    if (targeted.length === 0) return
    const visual = event.visual
    const origin = units.find((entry) => entry.id === event.actor)
    if (hero.classId === 'mage' && origin?.id === 'hero' && event.spell && animateMageSpell(this, event.spell, origin, targeted, speed)) return
    const color = visual === 'heal' || visual === 'healing-field' ? 0x93ebbc
      : visual === 'ward' ? 0xffdb9c : visual === 'blast' || visual === 'bolt' || visual === 'hex' ? 0xd7a5ff
      : hero.classId === 'archer' && origin?.id === 'hero' ? 0xc8f083 : 0xffcf91
    const model = this.add.graphics().setDepth(860)
    if (visual === 'abyss') {
      model.lineStyle(2, color, 0.8)
      model.strokeEllipse(arenaWidth / 2, 215, 930, 280)
      model.strokeEllipse(arenaWidth / 2, 215, 885, 248)
    }
    for (const unit of targeted) {
      const { x, y } = pointFor(unit)
      const hit = y - 55
      model.lineStyle(3, color, 0.9)
      if ((visual === 'arrow' || visual === 'bolt') && origin) {
        const source = pointFor(origin)
        model.lineBetween(source.x, source.y - 54, x, hit)
        model.strokeCircle(x, hit, 11)
      } else if (visual === 'heal' || visual === 'healing-field') {
        model.strokeEllipse(x, y - 9, 76, 21)
        model.lineBetween(x, hit - 19, x, hit + 19)
        model.lineBetween(x - 14, hit, x + 14, hit)
      } else if (visual === 'ward') {
        model.strokePoints(Array.from({ length: 6 }, (_, index) => {
          const theta = (index * Math.PI) / 3
          return new Phaser.Math.Vector2(x + 32 * Math.cos(theta), hit + 44 * Math.sin(theta))
        }), true)
      } else if (visual === 'blast' || visual === 'hex' || visual === 'abyss') {
        model.strokeEllipse(x, y - 12, 86, 26)
        model.strokeEllipse(x, y - 12, 63, 17)
        model.lineBetween(x, hit - 49, x, y - 11)
      } else {
        model.lineBetween(x - 28, hit + 13, x + 28, hit - 19)
        model.lineBetween(x - 19, hit + 25, x + 17, hit - 2)
      }
    }
    this.tweens.add({ targets: model, alpha: 0, duration: (visual === 'abyss' ? 360 : 260) / speed, onComplete: () => model.destroy() })
  }
}

export function startStage(parent: HTMLElement): Phaser.Game {
  return new Phaser.Game({
    type: Phaser.CANVAS,
    parent,
    width: arenaWidth,
    height: arenaHeight,
    transparent: true,
    scene: [BootScene, ArenaScene],
    scale: { mode: Phaser.Scale.NONE },
    fps: { target: 60 },
    banner: false,
    audio: { noAudio: true },
  })
}
