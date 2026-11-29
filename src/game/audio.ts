import { assetUrl } from '../assets'

const sampleSources = {
  'warrior-strike': { files: ['warrior-strike.mp3'], volume: 1 },
  'warrior-step': { files: ['warrior-step.mp3', 'warrior-step-alt.mp3', 'warrior-step-third.mp3'], volume: 0.36 },
  'warrior-cry': { files: ['warrior-cry.mp3'], volume: 1 },
  'warrior-blast': { files: ['warrior-blast.mp3'], volume: 1 },
  'archer-charge': { files: ['archer-charge.mp3'], volume: 0.46 },
  'archer-flight': { files: ['archer-flight.mp3', 'archer-flight.mp3'], volume: 0.48 },
  'archer-flight-fall': { files: ['archer-flight-fall.mp3', 'archer-flight-fall.mp3'], volume: 0.40 },
}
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
  enabled = this.loadPreference()

  constructor() {
    for (const cue of Object.keys(sampleSources) as SampleCue[]) {
      const { files, volume } = sampleSources[cue]
      const clips = files.map((file) => {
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
    try {
      localStorage.setItem('aurora-audio', this.enabled ? 'on' : 'off')
    } catch {
      // The preference still applies to the current session.
    }
    this.play('select')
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
