import { assetUrl } from '../assets'

const sampleSources = {
  'warrior-strike': { file: 'warrior-strike.mp3', voices: 1, volume: 1 },
  'warrior-step': { file: 'warrior-step.mp3', voices: 1, volume: 1 },
  'warrior-cry': { file: 'warrior-cry.mp3', voices: 1, volume: 1 },
  'warrior-blast': { file: 'warrior-blast.mp3', voices: 1, volume: 1 },
  'archer-charge': { file: 'archer-charge.mp3', voices: 1, volume: 0.59 },
  'archer-release': { file: 'archer-release.mp3', voices: 2, volume: 0.67 },
  'archer-fall': { file: 'archer-fall.mp3', voices: 2, volume: 0.53 },
  'archer-impact': { file: 'archer-impact.mp3', voices: 2, volume: 0.72 },
}
const battleTracks = ['battle-pulso-neon.mp3', 'battle-cerco-veu.mp3'] as const
export type BattleTrack = 0 | 1
type SampleCue = keyof typeof sampleSources
export type Cue = 'select' | 'hit' | 'heal' | 'victory' | 'defeat' | 'arcane-spark' | 'arcane-rain' | 'arcane-renew' | 'arcane-chorus' | 'arcane-void' | SampleCue

const notes: Record<Exclude<Cue, SampleCue>, number[]> = {
  select: [392, 523],
  hit: [165, 110],
  heal: [330, 440, 554],
  victory: [262, 330, 392, 523],
  defeat: [330, 262, 196],
  'arcane-spark': [440, 740, 990],
  'arcane-rain': [659, 587, 440, 349],
  'arcane-renew': [294, 392, 587],
  'arcane-chorus': [392, 523, 659, 784],
  'arcane-void': [158, 119, 238, 89],
}

function isSample(cue: Cue): cue is SampleCue {
  return Object.hasOwn(sampleSources, cue)
}

export class GameAudio {
  private context?: AudioContext
  private readonly samples = new Map<SampleCue, { clips: HTMLAudioElement[]; next: number }>()
  private readonly music = new Audio()
  private track: BattleTrack | null = null
  private musicPaused = false
  enabled = this.loadPreference()

  constructor() {
    this.music.loop = true
    this.music.volume = 0.24
    this.music.preload = 'none'
    for (const cue of Object.keys(sampleSources) as SampleCue[]) {
      const { file, voices, volume } = sampleSources[cue]
      const clips = Array.from({ length: voices }, () => {
        const sample = new Audio(assetUrl(file))
        sample.preload = this.enabled ? 'auto' : 'none'
        sample.volume = volume
        return sample
      })
      this.samples.set(cue, { clips, next: 0 })
    }
  }

  private loadPreference(): boolean {
    try {
      return localStorage.getItem('aurora-audio') !== 'off'
    } catch {
      return true
    }
  }

  toggle(): void {
    this.enabled = !this.enabled
    if (!this.enabled) for (const { clips } of this.samples.values()) for (const clip of clips) clip.pause()
    this.resumeBattleMusic()
    try {
      localStorage.setItem('aurora-audio', this.enabled ? 'on' : 'off')
    } catch {
      // The preference still applies to the current session.
    }
    this.play('select')
  }

  setBattleMusic(track: BattleTrack | null, paused: boolean): void {
    if (this.track !== track) {
      this.music.pause()
      this.track = track
      if (track === null) this.music.currentTime = 0
      else this.music.src = assetUrl(battleTracks[track])
    }
    this.musicPaused = paused
    this.resumeBattleMusic()
  }

  resumeBattleMusic(): void {
    if (!this.enabled || this.track === null || this.musicPaused) {
      if (!this.music.paused) this.music.pause()
    } else if (this.music.paused) {
      void this.music.play().catch(() => undefined)
    }
  }

  play(cue: Cue, speed = 1): void {
    if (!this.enabled) return
    if (isSample(cue)) {
      const pool = this.samples.get(cue)!
      const sample = pool.clips[pool.next]!
      pool.next = (pool.next + 1) % pool.clips.length
      sample.playbackRate = speed
      sample.currentTime = 0
      void sample.play().catch(() => {
        if (cue === 'warrior-strike' || cue === 'warrior-blast') this.play('hit')
      })
      return
    }
    if (typeof AudioContext === 'undefined') return
    try {
      const context = this.context ??= new AudioContext()
      if (context.state === 'suspended') void context.resume().catch(() => undefined)
      notes[cue].forEach((frequency, index) => {
        const start = context.currentTime + index * 0.07
        const oscillator = context.createOscillator()
        const envelope = context.createGain()
        oscillator.frequency.value = frequency
        oscillator.type = cue === 'arcane-void' || cue === 'arcane-spark' ? 'triangle' : 'sine'
        envelope.gain.setValueAtTime(0.001, start)
        envelope.gain.exponentialRampToValueAtTime(0.032, start + 0.025)
        envelope.gain.exponentialRampToValueAtTime(0.001, start + 0.22)
        oscillator.connect(envelope)
        envelope.connect(context.destination)
        oscillator.start(start)
        oscillator.stop(start + 0.23)
      })
    } catch {
      // Audio is optional when playback is unavailable.
    }
  }
}
