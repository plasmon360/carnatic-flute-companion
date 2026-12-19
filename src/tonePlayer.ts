import type { InjectionKey, Ref } from 'vue'

export type ToneSound = 'pure' | 'flute'
export type Pitch = { name: string; frequency: number }

export interface ToneControls {
  playing: Ref<number | null>
  toggle: (pitch: Pitch) => void
}

export const toneKey: InjectionKey<ToneControls> = Symbol('tone-player')

type Voice = { oscillator: OscillatorNode; gain: GainNode }

/** One voice at a time, with a short attack and release to avoid clicks. */
export class TonePlayer {
  private context?: AudioContext
  private voice?: Voice
  private generation = 0

  private createContext: () => AudioContext

  constructor(createContext: () => AudioContext = () => new AudioContext()) {
    this.createContext = createContext
  }

  stop() {
    this.generation++
    const voice = this.voice
    this.voice = undefined
    if (!voice || !this.context) return
    const now = this.context.currentTime
    const gain = voice.gain.gain
    gain.cancelScheduledValues(now)
    gain.setValueAtTime(gain.value, now)
    gain.linearRampToValueAtTime(0, now + 0.04)
    voice.oscillator.stop(now + 0.045)
  }

  async play(frequency: number, sound: ToneSound, volume: number, onEnded: () => void) {
    if (!Number.isFinite(frequency) || frequency <= 0 || frequency > 8000) {
      throw new RangeError('Invalid pitch frequency')
    }
    this.stop()
    const generation = this.generation
    const context = this.context ??= this.createContext()
    if (context.state === 'suspended') await context.resume()
    if (generation !== this.generation) return
    if (context.state !== 'running') throw new Error('Audio is not running')
    const oscillator = context.createOscillator()
    const gain = context.createGain()
    if (sound === 'flute') {
      // A simple flute-like harmonic profile, not a sampled venu.
      const real = new Float32Array(6)
      const imag = new Float32Array([0, 1, 0.16, 0.10, 0.035, 0.018])
      oscillator.setPeriodicWave(context.createPeriodicWave(real, imag))
    } else {
      oscillator.type = 'sine'
    }
    oscillator.frequency.setValueAtTime(frequency, context.currentTime)
    oscillator.connect(gain)
    gain.connect(context.destination)
    const now = context.currentTime
    const peak = 0.18 * Math.min(1, Math.max(0, volume))
    const duration = 1.55
    gain.gain.setValueAtTime(0, now)
    gain.gain.linearRampToValueAtTime(peak, now + 0.05)
    gain.gain.setValueAtTime(peak, now + duration - 0.16)
    gain.gain.linearRampToValueAtTime(0, now + duration)
    this.voice = { oscillator, gain }
    oscillator.onended = () => {
      oscillator.disconnect()
      gain.disconnect()
      if (generation === this.generation) {
        this.voice = undefined
        onEnded()
      }
    }
    oscillator.start(now)
    oscillator.stop(now + duration + 0.01)
  }
}
