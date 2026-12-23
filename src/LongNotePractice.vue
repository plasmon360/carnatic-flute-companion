<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import ToneButton from './ToneButton.vue'
import { scalePitch, type FluteScale } from './fluteScale'
import { useMicrophonePitch } from './useMicrophonePitch'
import { summarizeLongNote, inTuneCents, maxFrameGapMs, type LongNoteSample } from './longNote'

const props = defineProps<{ scale: FluteScale; bansuri?: boolean }>()
const emit = defineEmits<{ start: [] }>()
const offset = ref(0)
const goal = ref(60)
const samples = ref<LongNoteSample[]>([])
const elapsed = ref(0)
const finished = ref(false)
let started: number | null = null

const choices = computed(() => [
  [-5,'Lower Pa'],[-3,'Lower Dha'],[-1,'Lower Ni'],
  [0,'Sa'],[2,props.bansuri?'Re':'Ri₂'],[4,'Ga'],[5,'Ma'],
  [7,'Pa'],[9,'Dha'],[11,'Ni'],[12,'Upper Sa'],
].map(([step,label]) => ({ offset:Number(step), label, ...scalePitch(props.scale, Number(step)) })))
const target = computed(() => scalePitch(props.scale, offset.value))
const stats = computed(() => summarizeLongNote(samples.value, elapsed.value))
const haveData = computed(() => samples.value.length > 0)
const live = computed(() => state.value === 'listening' || state.value === 'requesting')
const capturing = computed(() => live.value && haveData.value && !finished.value)
const latest = computed(() => samples.value.at(-1))
const limits = computed(() => Math.max(50, Math.ceil(Math.max(0,...samples.value.map(s=>Math.abs(s.cents ?? 0)))/50)*50))
const seconds = computed(() => Math.max(goal.value, elapsed.value / 1000))
const chart = { left:64, right:748, top:24, bottom:164 }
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
  for (const s of samples.value) {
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

function finish(now=performance.now()) {
  if (started!==null) {
    elapsed.value=Math.max(0,Math.min(goal.value*1000,now-started))
    finished.value=true
  }
  started=null
  stop()
}
function onSample(frequency:number|null,now:number,dbfs:number) {
  const cents=frequency && Number.isFinite(frequency) && frequency>0
    ? 1200*Math.log2(frequency/target.value.frequency) : null
  // Begin on the chosen note, not the permission prompt or room noise.
  if (started===null) {
    if (cents===null || Math.abs(cents)>75) return
    started=now
  }
  const at=Math.min(goal.value*1000,now-started)
  samples.value.push({at,cents,dbfs})
  elapsed.value=at
  if (at>=goal.value*1000) finish(now)
}
const {state,message,start,stop,frequency}=useMicrophonePitch(()=>emit('start'),false,onSample)
function reset() {
  stop()
  started=null
  samples.value=[]
  elapsed.value=0
  finished.value=false
}
function begin() {
  reset()
  void start()
}
watch([offset,goal],reset)
watch(state,value=>{
  if((value==='error'||value==='idle')&&started!==null) {
    elapsed.value=Math.min(goal.value*1000,Math.max(elapsed.value,performance.now()-started))
    started=null
    finished.value=true
  }
})
const currentCents = computed(()=>frequency.value===null?null:1200*Math.log2(frequency.value/target.value.frequency))
const status=computed(()=>{
  if (state.value==='error') return message.value
  if (state.value==='requesting') return 'Waiting for microphone permission…'
  if (capturing.value) return 'Play the selected note and take breaks as needed. Pitch, level, and pauses are captured until the timer ends.'
  if (live.value) return 'Play '+target.value.name+' to begin recording automatically.'
  if (finished.value) return 'Attempt complete. Review pitch and amplitude below, then try again.'
  return 'Listen to Sa if needed, then start recording and hold your chosen note.'
})
</script>

<template>
  <section class="long-note" aria-label="Long note steadiness practice">
    <div class="long-toolbar">
      <label>Target note <select v-model.number="offset" :disabled="live"><option v-for="note in choices" :key="note.offset" :value="note.offset">{{ note.label }} · {{ note.name }}</option></select></label>
      <label>Recording length <select v-model.number="goal" :disabled="live"><option v-for="duration in [5,8,10,15,20,30,45,60]" :key="duration" :value="duration">{{ duration }} seconds</option></select></label>
      <div class="reference-note"><strong>{{ target.name }} · {{ target.frequency.toFixed(2) }} Hz</strong><ToneButton v-if="!live" :pitch="target" compact /></div>
      <button v-if="live" class="long-button secondary" type="button" @click="finish()">{{ haveData ? 'End attempt' : 'Cancel attempt' }}</button>
      <button v-else class="long-button" type="button" @click="begin">{{ finished ? 'Try again' : 'Start recording' }}</button>
    </div>
    <div class="record-status">
      <span :class="{ warning:state==='error' }" role="status">{{ status }}</span>
      <strong>{{ (elapsed/1000).toFixed(1) }} / {{ goal }} s</strong>
      <progress :value="elapsed" :max="goal*1000" aria-label="Recording progress"></progress>
    </div>
    <div class="readouts">
      <article><span>Pitch error now</span><strong>{{ signed(live ? currentCents : latest?.cents ?? null) }}</strong><small>0¢ is the target</small></article>
      <article><span>Pitch variation</span><strong>{{ format(stats.pitchSdCents,'¢') }}</strong><small>Lower is steadier (SD)</small></article>
      <article><span>Level variation</span><strong>{{ format(stats.levelSdDb,' dB') }}</strong><small>Lower is steadier (SD)</small></article>
      <article><span>Longest in tune</span><strong>{{ (stats.longestInTuneMs/1000).toFixed(1) }} s</strong><small>Within ±{{ inTuneCents }}¢</small></article>
    </div>
    <div class="plot">
      <div class="plot-heading"><h2>Pitch vs. time</h2><small>Average error: {{ signed(stats.pitchMeanCents) }}</small></div>
      <svg viewBox="0 0 770 199" role="img" aria-label="Pitch error in cents over time, with a green in-tune band">
        <rect :x="chart.left" :y="y(inTuneCents,-limits,limits)" :width="chart.right-chart.left" :height="y(-inTuneCents,-limits,limits)-y(inTuneCents,-limits,limits)" fill="#dceee6"/>
        <g v-for="tick in pitchTicks" :key="tick">
          <line :x1="chart.left" :x2="chart.right" :y1="y(tick,-limits,limits)" :y2="y(tick,-limits,limits)" :stroke="tick===0?'#548e80':'#dce5e3'" :stroke-dasharray="tick===0?'5 4':undefined"/>
          <text :x="chart.left-9" :y="y(tick,-limits,limits)+4" text-anchor="end">{{ tick }}¢</text>
        </g>
        <g v-for="tick in tickSeconds" :key="tick">
          <line :x1="x(tick*1000)" :x2="x(tick*1000)" :y1="chart.top" :y2="chart.bottom" stroke="#e3eae8"/>
          <text :x="x(tick*1000)" y="185" text-anchor="middle">{{ Number(tick.toFixed(1)) }}s</text>
        </g>
        <path :d="pitchTrace" fill="none" stroke="#126c60" stroke-width="2.6" stroke-linejoin="round" stroke-linecap="round" vector-effect="non-scaling-stroke"/>
        <text v-if="!haveData" x="406" y="98" text-anchor="middle">Your pitch trace will appear here</text>
      </svg>
      <p>The green band is ±25 cents from the target. Gaps mean no reliable pitch was detected.</p>
    </div>
    <div class="plot">
      <div class="plot-heading"><h2>Amplitude vs. time</h2><small>RMS microphone level · dBFS</small></div>
      <svg viewBox="0 0 770 199" role="img" aria-label="Microphone RMS amplitude in decibels relative to full scale over time">
        <g v-for="tick in levelTicks" :key="tick">
          <line :x1="chart.left" :x2="chart.right" :y1="y(tick,-90,0)" :y2="y(tick,-90,0)" stroke="#dce5e3"/>
          <text :x="chart.left-9" :y="y(tick,-90,0)+4" text-anchor="end">{{ tick }} dB</text>
        </g>
        <g v-for="tick in tickSeconds" :key="tick">
          <line :x1="x(tick*1000)" :x2="x(tick*1000)" :y1="chart.top" :y2="chart.bottom" stroke="#e3eae8"/>
          <text :x="x(tick*1000)" y="185" text-anchor="middle">{{ Number(tick.toFixed(1)) }}s</text>
        </g>
        <path :d="levelTrace" fill="none" stroke="#526ea6" stroke-width="2.6" stroke-linejoin="round" stroke-linecap="round" vector-effect="non-scaling-stroke"/>
        <text v-if="!haveData" x="406" y="98" text-anchor="middle">Your amplitude trace will appear here</text>
      </svg>
      <p>Look for a smooth, level trace. A dip can signal fading airflow. The level is relative to your microphone, not calibrated loudness.</p>
    </div>
    <div v-if="haveData" class="summary">
      <span><strong>{{ stats.voicedPercent.toFixed(0) }}%</strong> detected pitch</span>
      <span><strong>{{ stats.inTunePercent.toFixed(0) }}%</strong> time in tune (±{{ inTuneCents }}¢)</span>
      <span><strong>{{ (stats.voicedMs/1000).toFixed(1) }} s</strong> detected tone</span>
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
.summary{display:flex;flex-wrap:wrap;gap:12px 22px;font-size:14px;color:var(--muted)}
.summary strong{color:var(--teal)}
@media(max-width:670px){.long-note{padding:12px;gap:14px}.readouts{grid-template-columns:repeat(2,minmax(0,1fr))}.plot{padding:8px}.plot svg{font-size:16px}.long-button{margin-left:0}.long-toolbar label{flex:1;min-width:125px}}
</style>
