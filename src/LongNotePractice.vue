<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import ToneButton from './ToneButton.vue'
import { scalePitch, type FluteScale } from './fluteScale'
import { useMicrophonePitch } from './useMicrophonePitch'
import { summarizeLongNote, inTuneCents, maxFrameGapMs, type LongNoteSample } from './longNote'

import { LongNoteSeries, type HoldPhase, type HoldAttempt } from './longNoteRepeat'

const props = defineProps<{ scale: FluteScale; bansuri?: boolean }>()
const emit = defineEmits<{ start: [] }>()
const offset = ref(0)
const goal = ref(5)
const repetitions = ref(5)
const phase = ref<HoldPhase>('ready')
const completed = ref(0)
const attempts = ref<HoldAttempt[]>([])
const viewId = ref<number|null>(null)
const samples = ref<LongNoteSample[]>([])
const elapsed = ref(0)
const finished = ref(false)
let series: LongNoteSeries | null = null

const choices = computed(() => [
  [-5,'Lower Pa'],[-3,'Lower Dha'],[-1,'Lower Ni'],
  [0,'Sa'],[2,props.bansuri?'Re':'Ri₂'],[4,'Ga'],[5,'Ma'],
  [7,'Pa'],[9,'Dha'],[11,'Ni'],[12,'Upper Sa'],
].map(([step,label]) => ({ offset:Number(step), label, ...scalePitch(props.scale, Number(step)) })))
const target = computed(() => scalePitch(props.scale, offset.value))
const selected = computed(() => attempts.value.find(a=>a.id===viewId.value))
const displaySamples = computed(() => selected.value?.samples ?? samples.value)
const displayElapsed = computed(() => selected.value?.durationMs ?? elapsed.value)
const stats = computed(() => summarizeLongNote(displaySamples.value, displayElapsed.value))
const haveData = computed(() => displaySamples.value.length > 0)
const live = computed(() => state.value === 'listening' || state.value === 'requesting')
const capturing = computed(() => live.value && phase.value==='holding')
const latest = computed(() => displaySamples.value.at(-1))
const limits = computed(() => Math.max(50, Math.ceil(Math.max(0,...displaySamples.value.map(s=>Math.abs(s.cents ?? 0)))/50)*50))
const seconds = computed(() => Math.max(goal.value, displayElapsed.value / 1000))
const chart = { left:64, right:700, top:30, bottom:190 }
const tickSeconds = computed(() => Array.from({length:5}, (_,i)=>seconds.value*i/4))
const x = (at:number) => chart.left + (chart.right-chart.left)*at/(seconds.value*1000)
const y = (value:number,lo:number,hi:number) => chart.bottom - (chart.bottom-chart.top)*(Math.min(hi,Math.max(lo,value))-lo)/(hi-lo)
const pitchTicks = computed(() => [-limits.value, -limits.value/2,0,limits.value/2,limits.value])
const levelTicks = [-90,-60,-30,0]
function trace(kind:'cents'|'dbfs') {
  const lo = kind==='cents' ? -limits.value : -90
  const hi = kind==='cents' ? limits.value : 0
  let last: LongNoteSample | undefined
  const points:string[]=[]
  for (const s of displaySamples.value) {
    const v=s[kind]
    if (v===null) { last=undefined; continue }
    const op=last && s.at-last.at<=maxFrameGapMs ? 'L' : 'M'
    points.push(op+x(s.at).toFixed(2)+' '+y(v,lo,hi).toFixed(2))
    last=s
  }
  return points.join(' ')
}
const pitchTrace=computed(()=>trace('cents'))
const levelTrace=computed(()=>trace('dbfs'))
const format=(n:number|null,unit='')=>n===null?'—':n.toFixed(1)+unit
const signed=(n:number|null)=>n===null?'—':(n>0?'+':'')+n.toFixed(1)+'¢'

function sync() {
  if (!series) return
  if (phase.value!=='holding' && series.phase==='holding') viewId.value=null
  phase.value=series.phase
  samples.value=[...series.samples]
  elapsed.value=series.elapsed
  completed.value=series.completed
  attempts.value=series.attempts
  finished.value=series.phase==='done' && series.attempts.length>0
}
function finish(now=performance.now()) {
  series?.stop(now)
  sync()
  stop()
}
function onSample(frequency:number|null,now:number,dbfs:number) {
  const cents=frequency && Number.isFinite(frequency) && frequency>0
    ? 1200*Math.log2(frequency/target.value.frequency) : null
  if (!series) return
  series.sample(cents,now,dbfs)
  sync()
  if (series.phase==='done') stop()
}
const {state,message,start,stop,frequency}=useMicrophonePitch(()=>emit('start'),false,onSample)
function reset() {
  series=null
  stop()
  samples.value=[]
  attempts.value=[]
  completed.value=0
  elapsed.value=0
  viewId.value=null
  phase.value='ready'
  finished.value=false
}
function begin() {
  reset()
  series=new LongNoteSeries(goal.value*1000,repetitions.value)
  void start()
}
watch(goal,v=>{ if ((v===5||v===6||v===10)&&repetitions.value===1) repetitions.value=5 })
watch([offset,goal,repetitions,()=>props.scale],reset)
watch(state,value=>{
  if((value==='error'||value==='idle')&&series&&series.phase!=='done') {
    series.stop(performance.now())
    sync()
  }
})
const currentCents = computed(()=>frequency.value===null?null:1200*Math.log2(frequency.value/target.value.frequency))
const status=computed(()=>{
  if (state.value==='error') return message.value
  if (state.value==='requesting') return 'Waiting for microphone permission…'
  if (capturing.value) return 'Hold '+target.value.name+' steadily · repetition '+(completed.value+1)+'.'
  if (live.value && phase.value==='release') return 'Hold complete. Release the note and take a breath.'
  if (live.value) return 'Play '+target.value.name+' to automatically begin repetition '+(completed.value+1)+'.'
  if (finished.value) return 'Session ended. Review your repetitions below.'
  return 'Listen to Sa if needed, then start recording and hold your chosen note.'
})
</script>

<template>
  <section class="long-note" aria-label="Long note steadiness practice">
    <div class="long-toolbar">
      <label>Target note <select v-model.number="offset" :disabled="live"><option v-for="note in choices" :key="note.offset" :value="note.offset">{{ note.label }} · {{ note.name }}</option></select></label>
      <label>Hold duration <select v-model.number="goal" :disabled="live"><option v-for="duration in [5,6,8,10,15,20,30,45,60]" :key="duration" :value="duration">{{ duration }} seconds</option></select></label>
      <label>Repetitions <select v-model.number="repetitions" :disabled="live"><option v-for="count in [1,3,5,10,20,0]" :key="count" :value="count">{{ count===0?'Until stopped':count }}</option></select></label>
      <div class="reference-note"><strong>{{ target.name }} · {{ target.frequency.toFixed(2) }} Hz</strong><ToneButton v-if="!live" :pitch="target" compact /></div>
      <button v-if="live" class="long-button secondary" type="button" @click="finish()">End session</button>
      <button v-else class="long-button" type="button" @click="begin">{{ finished ? 'New session' : 'Start practice' }}</button>
    </div>
    <div class="record-status">
      <span :class="{ warning:state==='error' }" role="status">{{ status }}</span>
      <strong>{{ (elapsed/1000).toFixed(1) }} / {{ goal }} s · {{ completed }}{{ repetitions ? ' / '+repetitions : '' }} completed</strong>
      <progress :value="elapsed" :max="goal*1000" aria-label="Recording progress"></progress>
    </div>
    <div class="readouts">
      <article><span>{{ live ? 'Pitch error now' : 'Last pitch error' }}</span><strong>{{ signed(live ? currentCents : latest?.cents ?? null) }}</strong><small>0¢ is the target</small></article>
      <article><span>Pitch variation</span><strong>{{ format(stats.pitchSdCents,'¢') }}</strong><small>Lower is steadier (SD)</small></article>
      <article><span>Level variation</span><strong>{{ format(stats.levelSdDb,' dB') }}</strong><small>Lower is steadier (SD)</small></article>
      <article><span>Longest in tune</span><strong>{{ (stats.longestInTuneMs/1000).toFixed(1) }} s</strong><small>Within ±{{ inTuneCents }}¢</small></article>
    </div>
    <div class="plot">
      <div class="plot-heading"><h2>Pitch and amplitude vs. time</h2><small>{{ selected ? 'Repetition '+selected.id+' · ' : '' }}Average pitch error: {{ signed(stats.pitchMeanCents) }}</small></div>
      <div class="legend"><span class="pitch-key">Pitch error (left)</span><span class="level-key">Amplitude (right)</span><span class="band-key">In tune ±25¢</span></div>
      <svg viewBox="0 0 780 222" role="img" aria-label="Pitch error in cents on the left axis and RMS amplitude in dBFS on the right axis, over shared elapsed time">
        <text :x="chart.left" y="15" fill="#126c60">Pitch (¢)</text>
        <text :x="chart.right" y="15" text-anchor="end" fill="#526ea6">Amplitude (dBFS)</text>
        <rect :x="chart.left" :y="y(inTuneCents,-limits,limits)" :width="chart.right-chart.left" :height="y(-inTuneCents,-limits,limits)-y(inTuneCents,-limits,limits)" fill="#dceee6"/>
        <g v-for="tick in pitchTicks" :key="tick">
          <line :x1="chart.left" :x2="chart.right" :y1="y(tick,-limits,limits)" :y2="y(tick,-limits,limits)" :stroke="tick===0?'#548e80':'#dce5e3'" :stroke-dasharray="tick===0?'5 4':undefined"/>
          <text :x="chart.left-9" :y="y(tick,-limits,limits)+4" text-anchor="end" fill="#126c60">{{ tick }}</text>
        </g>
        <g v-for="tick in levelTicks" :key="tick">
          <line :x1="chart.right" :x2="chart.right+5" :y1="y(tick,-90,0)" :y2="y(tick,-90,0)" stroke="#526ea6"/>
          <text :x="chart.right+9" :y="y(tick,-90,0)+4" fill="#526ea6">{{ tick }}</text>
        </g>
        <g v-for="tick in tickSeconds" :key="tick">
          <line :x1="x(tick*1000)" :x2="x(tick*1000)" :y1="chart.top" :y2="chart.bottom" stroke="#e3eae8"/>
          <text :x="x(tick*1000)" y="210" text-anchor="middle">{{ Number(tick.toFixed(1)) }}s</text>
        </g>
        <path :d="levelTrace" fill="none" stroke="#526ea6" stroke-width="2" stroke-linejoin="round" stroke-linecap="round" vector-effect="non-scaling-stroke"/>
        <path :d="pitchTrace" fill="none" stroke="#126c60" stroke-width="2.4" stroke-linejoin="round" stroke-linecap="round" vector-effect="non-scaling-stroke"/>
        <text v-if="!haveData" x="382" y="110" text-anchor="middle">Your traces will appear here</text>
      </svg>
      <p>Look for a steady pitch near 0¢ and a smooth amplitude trace. Gaps in pitch mean no reliable note was detected. Amplitude is relative to the microphone, not calibrated loudness.</p>
    </div>
    <div v-if="haveData" class="summary">
      <span><strong>{{ stats.voicedPercent.toFixed(0) }}%</strong> detected pitch</span>
      <span><strong>{{ stats.inTunePercent.toFixed(0) }}%</strong> time in tune (±{{ inTuneCents }}¢)</span>
      <span><strong>{{ (stats.voicedMs/1000).toFixed(1) }} s</strong> detected tone</span>
    </div>
    <div v-if="attempts.length" class="history">
      <div class="plot-heading"><h2>Repetitions</h2><small>{{ live ? 'Review available after ending the session' : 'Select a repetition to review its chart' }} · Last {{ attempts.length }} shown</small></div>
      <button v-for="attempt in attempts" :key="attempt.id" type="button" :disabled="live" :class="{chosen: viewId===attempt.id || (viewId===null && !capturing && attempt.id===attempts.at(-1)?.id)}" @click="viewId=attempt.id">
        <strong>#{{ attempt.id }}</strong><span>{{ (attempt.durationMs/1000).toFixed(1) }} s{{ attempt.complete?'':' · Partial' }}</span><span>{{ format(summarizeLongNote(attempt.samples,attempt.durationMs).pitchSdCents,'¢') }} pitch SD</span><span>{{ format(summarizeLongNote(attempt.samples,attempt.durationMs).levelSdDb,' dB') }} level SD</span>
      </button>
    </div>
    <p class="long-hint">Use headphones for the tanpura, keep the microphone position fixed, and stop when you need a breath. Audio stays on your device; only live pitch and level estimates are shown, not recorded audio.</p>
  </section>
</template>

<style scoped>
.long-note{border:1px solid var(--line);border-radius:12px;padding:20px;background:white;display:grid;gap:18px;min-width:0}
.long-toolbar{display:flex;flex-wrap:wrap;align-items:end;gap:12px 16px}
.long-toolbar label{display:grid;gap:6px;font-size:13px;color:var(--muted);font-weight:600}
.long-toolbar select{font:inherit;font-size:15px;color:#243c38;background:white;border:1px solid #cbd8d4;border-radius:6px;padding:9px}
.reference-note{display:flex;align-items:center;gap:8px;font-size:14px;padding:8px 0;color:#345751}
.long-button{margin-left:auto;padding:10px 14px;border:1px solid var(--teal);border-radius:7px;color:white;background:var(--teal);font:inherit;font-weight:650;font-size:14px}
.long-button.secondary{background:white;color:var(--teal)}
.record-status{display:grid;grid-template-columns:1fr auto;align-items:center;gap:8px;font-size:14px;color:#405a56}
.record-status strong{font-variant-numeric:tabular-nums;white-space:nowrap}
.record-status progress{width:100%;grid-column:1/-1;accent-color:var(--teal);height:10px}
.warning{color:#a52b23}
.readouts{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:8px}
.readouts article{display:grid;gap:6px;background:#f5f8f7;border:1px solid #e2ebe8;border-radius:8px;padding:12px;min-width:0}
.readouts span,.readouts small{font-size:13px;color:var(--muted)}
.readouts strong{font-size:clamp(20px,3vw,26px);color:var(--teal);font-variant-numeric:tabular-nums;white-space:nowrap}
.plot{border:1px solid var(--line);padding:14px;border-radius:9px}
.plot-heading{display:flex;align-items:baseline;justify-content:space-between;flex-wrap:wrap;gap:8px}
.plot h2{font-size:18px;margin:0;color:#243c38}
.plot small,.plot p,.long-hint{font-size:13px;color:var(--muted);margin:0;line-height:1.55}
.plot svg{width:100%;display:block;overflow:visible;font-size:12px;fill:#536c66;margin:8px 0}
.legend{display:flex;flex-wrap:wrap;gap:8px 18px;font-size:12px;margin-top:9px;color:#405a56}.legend span{display:flex;align-items:center;gap:6px}.legend span:before{content:'';width:18px;height:3px;border-radius:2px;background:#126c60}.legend .level-key:before{background:#526ea6}.legend .band-key:before{height:10px;background:#dceee6;border:1px solid #a8cdbc}
.history{display:grid;gap:6px}.history h2{font-size:17px;margin:0;color:#243c38}.history small{color:var(--muted);font-size:12px}.history button{display:grid;grid-template-columns:36px 1fr 1fr 1fr;gap:8px;align-items:center;text-align:left;padding:10px;border:1px solid var(--line);background:white;border-radius:6px;font:inherit;font-size:13px;color:#345751}.history button.chosen{border-color:var(--teal);background:#f1f8f5}.history button:disabled{cursor:default}
.summary{display:flex;flex-wrap:wrap;gap:12px 22px;font-size:14px;color:var(--muted)}
.summary strong{color:var(--teal)}
@media(max-width:670px){.long-note{padding:12px;gap:14px}.readouts{grid-template-columns:repeat(2,minmax(0,1fr))}.plot{padding:8px}.plot svg{font-size:16px}.long-button{margin-left:0}.long-toolbar label{flex:1;min-width:125px}}
</style>
