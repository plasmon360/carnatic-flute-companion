import { ref, type InjectionKey, type Ref } from 'vue'

export type ToneSound = 'pure' | 'flute'
export type Pitch = { name: string; frequency: number }

export interface ToneControls {
  playing: Ref<symbol | null>
  toggle: (pitch: Pitch, button: symbol) => void
  stop: () => void
  sequenceIndex: Ref<number | null>
  playSequence: (pitches: readonly Pitch[], button: symbol, durations?: readonly number[]) => void
}

export const toneKey: InjectionKey<ToneControls> = Symbol('tone-player')

type Voice = { oscillator: OscillatorNode; gain: GainNode; startAt: number; endAt: number }

/** One voice at a time, with a short attack and release to avoid clicks. */
export class TonePlayer {
  private context?: AudioContext
  private voice?: Voice
  private generation = 0
  private quietAt = 0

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
    // A queued voice can be cancelled before it begins. Otherwise finish the
    // short release before starting any replacement, even on rapid clicks.
    if (now < voice.startAt || now >= voice.endAt) {
      gain.cancelScheduledValues(now)
      gain.setValueAtTime(0, now)
      voice.oscillator.stop(now)
      return
    }
    const releaseEnd = Math.min(now + 0.04, voice.endAt)
    if (typeof gain.cancelAndHoldAtTime === 'function') gain.cancelAndHoldAtTime(now)
    else {
      gain.cancelScheduledValues(now)
      gain.setValueAtTime(gain.value, now)
    }
    gain.linearRampToValueAtTime(0, releaseEnd)
    const stopAt = releaseEnd + 0.005
    voice.oscillator.stop(stopAt)
    this.quietAt = Math.max(this.quietAt, stopAt)
  }

  async play(frequency: number, sound: ToneSound, volume: number, onEnded: () => void, duration = 1.55) {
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
    const now = Math.max(context.currentTime, this.quietAt)
    const peak = 0.18 * Math.min(1, Math.max(0, volume))
    gain.gain.setValueAtTime(0, now)
    gain.gain.linearRampToValueAtTime(peak, now + Math.min(0.05,duration*0.18))
    gain.gain.setValueAtTime(peak, now + duration - Math.min(0.16,duration*0.25))
    gain.gain.linearRampToValueAtTime(0, now + duration)
    this.voice = { oscillator, gain, startAt: now, endAt: now + duration }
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

/** Reference sound state belongs to the clicked control, not its pitch. */
export function createToneControls(player: TonePlayer, sound: Ref<ToneSound>, volume: Ref<number>) {
  const playing = ref<symbol | null>(null)
  const playingName = ref('')
  const sequenceIndex = ref<number | null>(null)
  const audioError = ref('')
  let request = 0

  function stop() {
    request++
    player.stop()
    playing.value = null
    sequenceIndex.value = null
    playingName.value = ''
  }
  async function toggle(pitch: Pitch, button: symbol) {
    if (playing.value === button) { stop(); return }
    const id = ++request
    playing.value = button
    sequenceIndex.value = null
    playingName.value = pitch.name
    audioError.value = ''
    try {
      await player.play(pitch.frequency, sound.value, volume.value / 100, () => {
        if (id === request) {
          playing.value = null
          playingName.value = ''
        }
      })
    } catch {
      if (id === request) {
        stop()
        audioError.value = 'Cannot play audio. Check your browser audio settings and try again.'
      }
    }
  }
  // Advance only when the current oscillator finishes. The request token
  // prevents stale callbacks from restarting playback after cancellation.
  function playSequence(pitches: readonly Pitch[], button: symbol, durations?: readonly number[]) {
    if (playing.value === button) { stop(); return }
    if (!pitches.length) return
    const id = ++request
    const notes = [...pitches]
    const lengths = durations ? [...durations] : notes.map(()=>1)
    playing.value = button
    audioError.value = ''
    async function playNext(index: number) {
      if (id !== request) return
      if (index >= notes.length) {
        playing.value = null
        sequenceIndex.value = null
        playingName.value = ''
        return
      }
      const pitch = notes[index]
      sequenceIndex.value = index
      playingName.value = pitch.name
      try {
        await player.play(pitch.frequency, sound.value, volume.value / 100,
          () => { void playNext(index + 1) }, lengths[index])
      } catch {
        if (id === request) {
          stop()
          audioError.value = 'Cannot play audio. Check your browser audio settings and try again.'
        }
      }
    }
    void playNext(0)
  }
  return { playing, playingName, audioError, sequenceIndex, stop, toggle, playSequence }
}
