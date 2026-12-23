<script setup lang="ts">
import { computed, onUnmounted, ref, watch } from 'vue'
import { scaleId, scaleOptions, scalePitch, type FluteScale } from './fluteScale'

const props = defineProps<{ fluteScale: FluteScale }>()
const defaultSa: FluteScale = { tonic: 8, octave: 4 }
const selected = ref(scaleId(defaultSa))
const scale = computed(() => scaleOptions.flatMap(g => g.options).find(o => o.id === selected.value)?.scale ?? defaultSa)
const sa = computed(() => scalePitch(scale.value))
const pa = computed(() => scalePitch(scale.value, -5))
const lowSa = computed(() => scalePitch(scale.value, -12))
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
const voices = new Set<OscillatorNode>()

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
    pluck(pitches[index], next, index === 3 ? 1.05 : 0.85)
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
    bodyWave ??= makeWave(ctx, [1, .52, .43, .23, .18, .12, .09, .08, .06])
    buzzWave ??= makeWave(ctx, [.12, .19, .24, .32, .33, .26, .22, .19, .14, .11, .09, .07])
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
      error.value = 'Unable to play the tanpura. Check your browser audio settings and try again.'
    }
  } finally {
    if (id === generation) starting.value = false
  }
}
watch(volume, value => {
  if (context && master) master.gain.setTargetAtTime(value / 100, context.currentTime, 0.03)
})
watch(selected, () => {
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
      <button class="tanpura-play" type="button" :aria-pressed="playing" :disabled="starting" @click="playing ? stop() : start()">{{ playing ? '■ Stop' : starting ? 'Starting…' : '▶ Play' }}</button>
    </div>
    <div class="tanpura-settings">
      <label>Drone Sa
        <select v-model="selected">
          <optgroup v-for="group in scaleOptions" :key="group.octave" :label="'Octave ' + group.octave">
            <option v-for="option in group.options" :key="option.id" :value="option.id">{{ pitchName(option.scale) }}</option>
          </optgroup>
        </select>
      </label>
      <label>Volume <input v-model.number="volume" type="range" min="0" max="100" step="1" :aria-valuetext="volume + '%'"><output>{{ volume }}%</output></label>
      <label>Tempo <input v-model.number="tempo" type="range" min="24" max="96" step="2" :aria-valuetext="tempo + ' plucks per minute'"><output>{{ tempo }} plucks/min</output></label>
      <button v-if="selected !== scaleId(fluteScale)" class="match-scale" type="button" @click="selected = scaleId(fluteScale)">Match flute Sa ({{ pitchName(fluteScale) }})</button>
    </div>
    <p class="tanpura-detail"><span>{{ pa.name }} · {{ pitchName(scale) }} · {{ pitchName(scale) }} · {{ lowSa.name }}</span><span>Sa {{ sa.frequency.toFixed(2) }} Hz</span><span>Use headphones during microphone practice.</span></p>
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
