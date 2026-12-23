<script setup lang="ts">
import { computed, onUnmounted, ref, watch } from 'vue'
import { scaleId, scaleOptions, scalePitch, type FluteScale } from './fluteScale'

const props = defineProps<{ fluteScale: FluteScale }>()
const defaultSa: FluteScale = { tonic: 8, octave: 4 }
const selected = ref(scaleId(defaultSa))
const scale = computed(() => scaleOptions.flatMap(g => g.options).find(o => o.id === selected.value)?.scale ?? defaultSa)
const sa = computed(() => scalePitch(scale.value))
const acoustic = computed(() => selected.value === scaleId(defaultSa))
const droneRegister = ref<'medium' | 'low'>('medium')
const droneOffset = computed(() => acoustic.value ? (droneRegister.value === 'medium' ? -12 : -24) : 0)
const droneSa = computed(() => scalePitch(scale.value, droneOffset.value))
const pa = computed(() => scalePitch(scale.value, droneOffset.value - 5))
const lowSa = computed(() => scalePitch(scale.value, droneOffset.value - 12))
function formatPitch(name: string) {
  return name.replace('A♭', 'G♯').replace('E♭', 'D♯')
}
const volume = ref(35)
const tempo = ref(48)
const playing = ref(false)
const starting = ref(false)
const error = ref('')
let context: AudioContext | undefined
let bodyWave: PeriodicWave | undefined
let buzzWave: PeriodicWave | undefined
let master: GainNode | undefined
let timer: ReturnType<typeof setInterval> | undefined
let generation = 0
let next = 0
let index = 0
const voices = new Set<AudioScheduledSourceNode>()
type SampleBank = [AudioBuffer, AudioBuffer, AudioBuffer]
let samplePromise: Promise<SampleBank> | undefined
let activeSamples: SampleBank | undefined
let activeSampleRate = 1

// These are individual recorded string plucks, tuned to a lower G♯ drone.
// Their natural decay is retained, and the scheduler controls timing only.
const sampleUrls = [
  new URL('./assets/tanpura/gsharp4/pa.wav', import.meta.url).href,
  new URL('./assets/tanpura/gsharp4/sa.wav', import.meta.url).href,
  new URL('./assets/tanpura/gsharp4/low.wav', import.meta.url).href,
] as const
function loadSamples(ctx: AudioContext): Promise<SampleBank> {
  samplePromise ??= Promise.all(sampleUrls.map(async url => {
    const response = await fetch(url)
    if (!response.ok) throw new Error('Tanpura sample could not be loaded')
    return ctx.decodeAudioData(await response.arrayBuffer())
  })).then(([pa, sa, low]) => [pa, sa, low] as SampleBank).catch(error => {
    samplePromise = undefined
    throw error
  })
  return samplePromise
}
function pluckSample(buffer: AudioBuffer, at: number, accent: number) {
  if (!context || !master) return
  const source = context.createBufferSource()
  const gain = context.createGain()
  source.buffer = buffer
  // Raise the recorded pluck by one octave for medium register without changing the pluck schedule.
  source.playbackRate.value = activeSampleRate
  gain.gain.value = 0.45 * accent
  source.connect(gain)
  gain.connect(master)
  voices.add(source)
  source.onended = () => {
    voices.delete(source)
    source.disconnect()
    gain.disconnect()
  }
  source.start(at)
}

function makeWave(ctx: AudioContext, harmonics: number[]) {
  return ctx.createPeriodicWave(new Float32Array(harmonics.length + 1), new Float32Array([0, ...harmonics]))
}
function pitchName(s: FluteScale) {
  return s.tonic === 8 ? 'G♯' + s.octave : scalePitch(s).name
}
function pluck(frequency: number, at: number, accent: number) {
  if (!context || !master || !bodyWave || !buzzWave) return
  const ctx = context
  const output = master
  // A sustained string body plus a quickly decaying bright bridge component.
  // The sound is synthesized: no external audio assets or samples.
  for (const [wave, amplitude, sustain, decay] of [
    [bodyWave, 0.17 * accent, 3.8, 1.25],
    [buzzWave, 0.045 * accent, 1.8, 0.40],
  ] as const) {
    const osc = ctx.createOscillator()
    const envelope = ctx.createGain()
    osc.setPeriodicWave(wave)
    osc.frequency.value = frequency
    envelope.gain.setValueAtTime(0.0001, at)
    envelope.gain.exponentialRampToValueAtTime(amplitude, at + 0.025)
    envelope.gain.exponentialRampToValueAtTime(amplitude * 0.36, at + decay)
    envelope.gain.exponentialRampToValueAtTime(0.0001, at + sustain)
    osc.connect(envelope)
    envelope.connect(output)
    voices.add(osc)
    osc.onended = () => { voices.delete(osc); osc.disconnect(); envelope.disconnect() }
    osc.start(at)
    osc.stop(at + sustain + 0.02)
  }
}
function schedule() {
  if (!context || !master || !playing.value) return
  const now = context.currentTime
  // Do not enqueue a burst of overdue plucks after a suspended/background tab.
  if (next < now) next = now + 0.025
  while (next < now + 0.20) {
    const f = sa.value.frequency
    // Lower Pa is a just fifth above low Sa; the final string is low Sa.
    const pitches = [f * 0.75, f, f, f * 0.5]
    if (activeSamples) {
      const sample = activeSamples[index === 0 ? 0 : index === 3 ? 2 : 1]
      pluckSample(sample, next, index === 2 ? 0.86 : 1)
    } else {
      pluck(pitches[index], next, index === 3 ? 1.05 : 0.85)
    }
    index = (index + 1) % 4
    next += 60 / tempo.value
  }
}
function stop() {
  generation++
  starting.value = false
  playing.value = false
  if (timer !== undefined) clearInterval(timer)
  timer = undefined
  const output = master
  master = undefined
  activeSamples = undefined
  if (output && context) {
    const now = context.currentTime
    output.gain.cancelScheduledValues(now)
    output.gain.setTargetAtTime(0, now, 0.012)
    for (const osc of voices) { try { osc.stop(now + 0.065) } catch { /* already ended */ } }
    voices.clear()
    setTimeout(() => output.disconnect(), 100)
  }
}
async function start() {
  if (starting.value || playing.value) return
  const id = ++generation
  starting.value = true
  error.value = ''
  try {
    const ctx = context ??= new AudioContext()
    if (ctx.state !== 'running') await ctx.resume()
    if (id !== generation) return
    if (ctx.state !== 'running') throw new Error('Audio unavailable')
    if (acoustic.value) {
      const samples = await loadSamples(ctx)
      if (id !== generation) return
      activeSamples = samples
      activeSampleRate = droneRegister.value === 'medium' ? 2 : 1
    } else {
      bodyWave ??= makeWave(ctx, [1, .52, .43, .23, .18, .12, .09, .08, .06])
      buzzWave ??= makeWave(ctx, [.12, .19, .24, .32, .33, .26, .22, .19, .14, .11, .09, .07])
    }
    master = ctx.createGain()
    master.gain.value = volume.value / 100
    master.connect(ctx.destination)
    index = 0
    next = ctx.currentTime + 0.035
    playing.value = true
    schedule()
    timer = setInterval(schedule, 75)
  } catch {
    if (id === generation) {
      stop()
      error.value = acoustic.value
        ? 'Unable to load or play the recorded tanpura samples. Check your connection and try again.'
        : 'Unable to play the tanpura. Check your browser audio settings and try again.'
    }
  } finally {
    if (id === generation) starting.value = false
  }
}
watch(volume, value => {
  if (context && master) master.gain.setTargetAtTime(value / 100, context.currentTime, 0.03)
})
watch([selected, droneRegister], () => {
  if (playing.value || starting.value) { stop(); void start() }
})
onUnmounted(() => {
  stop()
  if (context && context.state !== 'closed') void context.close().catch(() => {})
})
</script>

<template>
  <section class="tanpura" aria-label="Tanpura drone">
    <div class="tanpura-heading">
      <strong>Tanpura <span>Pa · Sa · Sa · Sa</span></strong>
      <button class="tanpura-play" type="button" :aria-pressed="playing" @click="playing || starting ? stop() : start()">{{ playing ? '■ Stop' : starting ? 'Cancel loading' : '▶ Play' }}</button>
    </div>
    <div class="tanpura-settings">
      <label>Flute reference Sa
        <select v-model="selected">
          <optgroup v-for="group in scaleOptions" :key="group.octave" :label="'Octave ' + group.octave">
            <option v-for="option in group.options" :key="option.id" :value="option.id">{{ pitchName(option.scale) }}</option>
          </optgroup>
        </select>
      </label>
      <label v-if="acoustic">Drone register
        <select v-model="droneRegister">
          <option value="medium">Medium (G♯3)</option>
          <option value="low">Low (G♯2)</option>
        </select>
      </label>
      <label>Volume <input v-model.number="volume" type="range" min="0" max="100" step="1" :aria-valuetext="volume + '%'"><output>{{ volume }}%</output></label>
      <label>Tempo <input v-model.number="tempo" type="range" min="24" max="96" step="2" :aria-valuetext="tempo + ' plucks per minute'"><output>{{ tempo }} plucks/min</output></label>
      <button v-if="selected !== scaleId(fluteScale)" class="match-scale" type="button" @click="selected = scaleId(fluteScale)">Match flute Sa ({{ pitchName(fluteScale) }})</button>
    </div>
    <p class="tanpura-detail"><span>{{ acoustic ? 'Recorded strings' : 'Synthesized drone' }}: {{ formatPitch(pa.name) }} · {{ formatPitch(droneSa.name) }} · {{ formatPitch(droneSa.name) }} · {{ formatPitch(lowSa.name) }}</span><span>Flute Sa {{ sa.frequency.toFixed(2) }} Hz</span><span v-if="acoustic">Drone Sa {{ droneSa.frequency.toFixed(2) }} Hz ({{ droneRegister === 'medium' ? 'one octave lower' : 'two octaves lower' }})</span><span>Use headphones during microphone practice.</span><a v-if="acoustic" href="https://freesound.org/people/luckylittleraven/packs/23512/" target="_blank" rel="noopener noreferrer">Sample credits (CC0)</a></p>
    <p v-if="error" class="tanpura-error" role="alert">{{ error }}</p>
  </section>
</template>

<style scoped>
.tanpura{border:1px solid var(--line);border-radius:9px;padding:13px 14px;margin:0 0 20px;background:#f6faf9;display:grid;gap:12px;min-width:0}
.tanpura-heading{display:flex;gap:12px;align-items:center;justify-content:space-between}
.tanpura-heading strong{font-size:16px;color:var(--teal);display:flex;align-items:baseline;flex-wrap:wrap;gap:8px}
.tanpura-heading strong span{font-size:13px;font-weight:500;color:var(--muted)}
.tanpura-play{min-width:90px;border:1px solid var(--teal);border-radius:6px;padding:7px 12px;background:var(--teal);color:white;font-weight:600;font-size:14px}
.tanpura-play[aria-pressed=true]{background:white;color:var(--teal)}
.tanpura-settings{display:flex;align-items:center;flex-wrap:wrap;gap:12px 20px}
.tanpura-settings label{display:flex;align-items:center;gap:7px;flex-wrap:wrap;font-size:14px;color:var(--muted);font-weight:600}
.tanpura-settings select{border:1px solid #c9d9d4;border-radius:5px;padding:5px 7px;background:white;color:#203c39}
.tanpura-settings input{width:95px;accent-color:var(--teal)}
.tanpura-settings output{font-size:13px;font-weight:500;font-variant-numeric:tabular-nums;color:#344c48}
.match-scale{background:white;border:1px solid #bcd8d0;border-radius:5px;color:var(--teal);padding:6px 9px;font-size:13px}
.tanpura-detail{font-size:12px;margin:0;display:flex;flex-wrap:wrap;gap:4px 14px;color:var(--muted)}
.tanpura-error{font-size:13px;color:#a52b23;margin:0}
@media(max-width:600px){.tanpura-settings{gap:10px}.tanpura-settings label{width:100%}.tanpura-settings input{flex:1;max-width:150px}}
</style>
