<script setup lang="ts">
import { computed, inject, onBeforeUnmount, ref, watch } from 'vue'
import ToneButton from './ToneButton.vue'
import { toneKey } from './tonePlayer'
import { describeFingering, ragas, matchFingeringPitch } from './fingeringChart'
import { exercises, targets, PracticeSession, tolerance, historyKey, readHistory, type ExerciseId, type PracticeRaga, type PracticeResult } from './guidedPractice'
import { useMicrophonePitch } from './useMicrophonePitch'

const emit = defineEmits<{ change: [] }>()
const raga = ref<PracticeRaga>('shankarabharanam')
const exercise = ref<ExerciseId>('three')
const sequence = computed(() => targets(raga.value, exercise.value))
const tone = inject(toneKey)!
const previewButton = Symbol('exercise-preview')
const previewing = computed(() => tone.playing.value === previewButton)
const previewIndex = computed(() => previewing.value ? tone.sequenceIndex.value : null)
const index = ref(0)
const progress = ref(0)
const release = ref(false)
const latest = ref<number | null>(null)
const result = ref<PracticeResult | null>(null)
const history = ref<PracticeResult[]>(readHistory({ getItem: key => localStorage.getItem(key) }))
const saveError = ref(false)
let session: PracticeSession | null = null

function onSample(frequency: number | null, now: number) {
  if (state.value !== 'listening') return
  latest.value = frequency
  session ??= new PracticeSession(sequence.value.map(n => n.frequency), now)
  session.sample(frequency, now)
  index.value = session.index
  progress.value = session.progress
  release.value = session.needsRelease
  if (session.done) {
    result.value = session.result(raga.value, exercise.value, now)
    history.value = [result.value, ...history.value].slice(0,100)
    try { localStorage.setItem(historyKey, JSON.stringify(history.value)); saveError.value = false }
    catch { saveError.value = true }
    stop()
    session = null
  }
}
const { state, message, start, stop } = useMicrophonePitch(() => emit('change'), false, onSample)
const active = computed(() => state.value === 'listening' || state.value === 'requesting')
const target = computed(() => sequence.value[Math.min(previewIndex.value ?? index.value, sequence.value.length-1)])
const reading = computed(() => matchFingeringPitch(latest.value, raga.value, false))
const cents = computed(() => latest.value === null ? null : 1200 * Math.log2(latest.value / target.value.frequency))
const inTune = computed(() => cents.value !== null && Math.abs(cents.value) <= tolerance)
const feedback = computed(() => {
  if (state.value === 'error') return message.value
  if (state.value === 'requesting') return 'Waiting for microphone permission…'
  if (previewing.value) return 'Listen to the exercise. Then try it on your flute.'
  if (result.value) return 'Exercise complete!'
  if (!active.value) return 'Listen to the notes, then start when ready.'
  if (release.value) return 'Stop blowing briefly, then play Sa again.'
  if (cents.value === null) return 'Play the highlighted note.'
  if (Math.abs(cents.value) >= 50) return 'Different note — check your fingering.'
  if (!inTune.value) return cents.value < 0 ? 'A little flat — gently adjust the air stream.' : 'A little sharp — gently adjust the air stream.'
  return 'Correct note — keep holding it.'
})
function reset() {
  stop()
  session = null
  index.value = 0; progress.value = 0; release.value = false; latest.value = null; result.value = null
}
function begin() { tone.stop(); reset(); void start() }
onBeforeUnmount(() => { if (previewing.value) tone.stop() })
watch([raga,exercise], () => { reset(); emit('change') })
const ragaName = (id: PracticeRaga) => ragas.find(r => r.id === id)?.name
const exerciseName = (id: ExerciseId) => exercises.find(e => e.id === id)?.name
const seconds = (ms: number) => (ms/1000).toFixed(1) + ' s'
</script>
<template>
  <section class="guided">
    <div class="setup">
      <label>Raga<select v-model="raga" :disabled="active"><option v-for="item in ragas.filter(r => r.id !== 'all')" :key="item.id" :value="item.id">{{ item.name }}</option></select></label>
      <label>Exercise<select v-model="exercise" :disabled="active"><option v-for="item in exercises" :key="item.id" :value="item.id">{{ item.name }}</option></select></label>
      <div class="setup-tonic"><small>My flute</small><strong>F5 Sa · 698.46 Hz</strong></div>
    </div>
    <div class="exercise-panel">
      <div class="section-top"><h2>Play the sequence</h2><div class="sequence-actions"><span aria-live="polite">{{ previewing ? 'Listening · ' + ((previewIndex ?? 0) + 1) : index }} of {{ sequence.length }} notes</span><button type="button" class="action secondary" :disabled="active" @click="tone.playSequence(sequence, previewButton)">{{ previewing ? '■ Stop exercise' : '▶ Listen to exercise' }}</button></div></div>
      <div class="sequence" :style="{ '--count': sequence.length }">
        <div v-for="(note,i) in sequence" :key="i" class="step" :class="{ current: !previewing && i === index, complete: !previewing && i < index, preview: previewIndex === i }" :aria-current="i === (previewIndex ?? index) ? 'step' : undefined">
          <strong>{{ note.symbols[0] }}</strong><span>{{ note.name }}</span><span v-if="i < index" class="check" aria-label="Completed">✓</span><ToneButton v-else :pitch="note" compact :disabled="active || previewing" />
        </div>
      </div>
      <div v-if="!result" class="live-grid">
        <div class="target">
          <div class="section-top"><small>{{ previewing ? 'Listening to' : 'Target note' }}</small><ToneButton :pitch="target" :disabled="active || previewing" listen-label="Listen to note" /></div>
          <div class="note-big">{{ target.symbols[0] }} <span>{{ target.name }}</span></div>
          <small>{{ target.frequency.toFixed(2) }} Hz · {{ target.air === 'Normal' ? 'Normal air' : 'Try faster air' }}</small>
          <div class="hole-labels"><span>Blow</span><span v-for="n in 8" :key="n">{{ n }}</span></div>
          <div class="flute-track" role="img" :aria-label="describeFingering(target.holes)"><span class="mouth"></span><span v-for="(hole,i) in target.holes" :key="i" class="finger" :class="hole"></span></div>
          <p class="fine">{{ describeFingering(target.holes) }} <span v-if="!target.reported">Reference fingering; verify on your flute.</span></p>
        </div>
        <div class="detector" :class="{ tuned: inTune && active && !release }">
          <small>Live pitch</small>
          <div class="note-big">{{ active ? reading?.nearest.name ?? '—' : '—' }}</div>
          <small>{{ active && latest !== null ? latest.toFixed(2) + ' Hz' : 'Waiting for sound' }} <span v-if="active && cents !== null"> · {{ cents > 0 ? '+' : '' }}{{ cents.toFixed(1) }} cents from target</span></small>
          <div class="meter"><span class="zero"></span><span v-if="active && cents !== null" class="needle" :style="{ left: (50 + Math.max(-50,Math.min(50,cents))) + '%' }"></span></div>
          <div class="meter-labels"><span>Flat</span><span>In tune</span><span>Sharp</span></div>
          <div class="hold-label"><span>Hold steady</span><strong>{{ Math.floor(progress*100) }}%</strong></div>
          <progress :value="progress" max="1" aria-label="Steady note progress"></progress>
        </div>
      </div>
      <div class="practice-actions">
        <p role="status" :class="{ error: state === 'error' }">{{ feedback }}</p>
        <button v-if="active" class="action secondary" @click="reset">{{ state === 'requesting' ? 'Cancel' : 'Stop & reset' }}</button>
        <button v-else class="action" @click="begin">{{ result ? 'Practice again' : 'Start practice' }}</button>
      </div>
      <p class="fine">Hold each note within ±{{ tolerance }} cents for one second. No time limit or rhythm penalty. Reference playback is disabled while listening.</p>
    </div>
    <div v-if="result" class="exercise-panel results">
      <div class="section-top"><h2>Session results</h2><strong class="score">{{ result.score }} / 100</strong></div>
      <div class="metrics"><div v-for="metric in (['accuracy','intonation','stability'] as const)" :key="metric"><small>{{ metric === 'accuracy' ? 'Note accuracy' : metric === 'intonation' ? 'Intonation' : 'Stability' }}</small><strong>{{ result[metric] }}%</strong><progress :value="result[metric]" max="100"></progress></div></div>
      <div class="table-scroll"><table><thead><tr><th>Swara</th><th>Accuracy</th><th>Pitch error</th><th>Stability</th><th>Hold</th><th>Time to hold</th></tr></thead><tbody><tr v-for="(note,i) in result.notes" :key="i"><td>{{ sequence[i].symbols[0] }} · {{ sequence[i].name }}</td><td>{{ note.accuracy }}%</td><td>{{ note.meanError > 0 ? '+' : '' }}{{ note.meanError }} cents</td><td>{{ note.stability }}%</td><td>{{ seconds(note.holdMs) }}</td><td>{{ seconds(note.acquisitionMs) }}</td></tr></tbody></table></div>
      <p class="fine">Time to hold measures the wait until the successful steady note begins, not the exact silence between notes. Timing is not scored.</p>
    </div>
    <div class="exercise-panel">
      <div class="section-top"><h2>Practice history</h2><a href="#progress">View progress →</a><span>{{ history.length }} sessions</span></div>
      <p v-if="saveError" class="error" role="alert">Browser storage is unavailable. This session is visible but may not survive refresh.</p>
      <p v-if="!history.length" class="fine">Complete your first exercise to start tracking progress.</p>
      <template v-else>
        <div class="metrics"><div><small>Best score</small><strong>{{ Math.max(...history.map(h => h.score)) }}%</strong></div><div><small>Practice time</small><strong>{{ Math.round(history.reduce((sum,h) => sum+h.durationMs,0)/1000) }} s</strong></div><div><small>Latest score</small><strong>{{ history[0].score }}%</strong></div></div>
        <div class="table-scroll"><table><thead><tr><th>Date</th><th>Exercise</th><th>Raga</th><th>Score</th></tr></thead><tbody><tr v-for="(item,i) in history" :key="i"><td>{{ new Date(item.date).toLocaleString(undefined,{dateStyle:'short',timeStyle:'short'}) }}</td><td>{{ exerciseName(item.exercise) }}</td><td>{{ ragaName(item.raga) }}</td><td>{{ item.score }}%</td></tr></tbody></table></div>
      </template>
      <p class="fine">The latest 100 completed sessions are saved on this browser only. No audio recordings are saved.</p>
    </div>
    <details class="scoring"><summary>How scoring works</summary><p>Note accuracy (40%): fraction of detected voiced readings closest to the requested pitch during attempts. Silence is excluded. Intonation (35%): average absolute pitch error during a successful hold. Stability (25%): variation in pitch during that hold. These are beginner practice estimates using equal-tempered reference pitches, not a complete assessment of Carnatic tone or gamakas.</p></details>
  </section>
</template>
<style scoped>
.guided{display:grid;gap:12px;margin-bottom:12px}.setup,.exercise-panel{border:1px solid var(--line);border-radius:10px;padding:14px;background:white}.setup{display:flex;flex-wrap:wrap;align-items:end;gap:12px;background:#f8faf9}.setup label{display:grid;gap:5px;flex:1 1 180px;font-size:12px;font-weight:650;color:var(--muted)}.setup select{width:100%;padding:8px;border:1px solid #c9d9d4;border-radius:6px;background:white;color:#243c38}.setup-tonic{display:grid;gap:5px;padding:4px 8px;color:var(--teal)}.setup-tonic small,small{font-size:12px;color:var(--muted)}.section-top{display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap}.section-top h2{font-size:17px;margin:0}.section-top>span{font-size:12px;color:var(--muted)}.sequence{display:grid;grid-template-columns:repeat(var(--count),minmax(0,1fr));gap:6px;margin:12px 0}.step{border:1px solid var(--line);border-radius:7px;display:grid;justify-items:center;gap:3px;padding:9px 4px;background:#f8faf9}.step strong{font-size:23px;color:var(--teal)}.step>span{font-size:12px;color:var(--muted)}.step.current{border:2px solid var(--teal);background:var(--pale);padding:8px 3px}.step.complete{background:#e6f5ea;border-color:#a6d5b5}.step .check{font-size:22px;color:var(--teal);height:32px}.live-grid{display:grid;grid-template-columns:1fr 1fr;gap:10px}.target,.detector{border:1px solid var(--line);border-radius:8px;padding:12px;min-width:0}.detector.tuned{background:#f0f9f3;border-color:#9ccdb0}.note-big{font-size:32px;font-weight:700;color:var(--teal);line-height:1.3}.note-big span{font-size:20px;color:#496861}.hole-labels,.flute-track{display:grid;grid-template-columns:repeat(9,minmax(0,1fr));align-items:center;justify-items:center;gap:2px;padding:0 6px;max-width:380px}.hole-labels{margin-top:10px;font-size:10px;color:var(--muted)}.flute-track{height:32px;border-radius:10px;background:linear-gradient(#e2bf86,#c09558 55%,#d8ad6b);border:1px solid #ae804a}.finger,.mouth{width:min(15px,95%);aspect-ratio:1;border-radius:50%;border:1px solid #6e5132;background:#fff4dd}.mouth,.finger.closed{background:#30281f}.finger.partial{background:linear-gradient(90deg,#30281f 50%,#fff4dd 50%)}.meter{position:relative;height:9px;background:linear-gradient(90deg,#e7ded0 25%,#b6ddc9 25%,#b6ddc9 75%,#e7ded0 75%);border-radius:7px;margin:15px 0 5px}.zero,.needle{position:absolute;left:50%;height:15px;top:-3px;width:1px;background:#718b7d}.needle{width:4px;background:var(--teal);border-radius:3px;transform:translateX(-50%)}.meter-labels,.hold-label{display:flex;justify-content:space-between;font-size:11px;color:var(--muted)}.hold-label{margin-top:15px}.guided progress{width:100%;height:9px;accent-color:var(--teal);display:block;margin-top:5px}.practice-actions{display:flex;justify-content:space-between;align-items:center;gap:12px;margin-top:12px}.practice-actions p{margin:0;font-size:13px;color:var(--teal);font-weight:650}.action{border:1px solid var(--teal);background:var(--teal);color:white;border-radius:6px;padding:9px 14px;font-size:13px;font-weight:650;white-space:nowrap}.action.secondary{background:white;color:var(--teal)}.error{color:#a52b23!important}.guided .fine{margin-top:8px;font-size:12px}.score{font-size:24px;color:var(--teal)}.metrics{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px;margin:12px 0}.metrics>div{border:1px solid var(--line);padding:10px;border-radius:7px;display:grid;gap:4px}.metrics strong{font-size:23px;color:var(--teal)}.guided table{font-size:12px}.guided th,.guided td{padding:8px 10px}.scoring{font-size:13px;color:var(--muted)}.scoring summary{cursor:pointer;color:var(--teal);font-weight:600}.scoring p{font-size:13px;margin-top:8px}@media(max-width:650px){.live-grid{grid-template-columns:1fr}.sequence{grid-template-columns:repeat(3,minmax(0,1fr))}.metrics strong{font-size:18px}.practice-actions{flex-wrap:wrap}}
.sequence-actions{display:flex;align-items:center;gap:12px;flex-wrap:wrap}.sequence-actions span{font-size:12px;color:var(--muted)}.step.preview{background:#e3f2ed;border-color:var(--teal);box-shadow:inset 0 0 0 1px var(--teal)}.action:disabled{opacity:.5;cursor:not-allowed}
</style>
