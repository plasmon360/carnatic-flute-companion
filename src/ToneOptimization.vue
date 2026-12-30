<script setup lang="ts">
import {computed,ref,watch,onBeforeUnmount} from 'vue'
import {scalePitch,scaleId,type FluteScale} from './fluteScale'
import {useMicrophonePitch,useSiteMicrophone,type MicrophoneFrame} from './useMicrophonePitch'
import {toneSummary,bestTone,type ToneTrial,type TonePoint} from './toneAnalysis'
import ToneButton from './ToneButton.vue'
const props=defineProps<{scale:FluteScale;bansuri?:boolean}>()
const emit=defineEmits<{start:[];active:[boolean]}>()
const choices=computed(()=>[[-5,'Lower Pa'],[-3,'Lower Dha'],[-1,'Lower Ni'],[0,'Sa'],[2,props.bansuri?'Re':'Ri₂'],[4,'Ga'],[5,'Ma'],[7,'Pa'],[9,'Dha'],[11,'Ni'],[12,'Upper Sa'],[14,'Upper Re'],[16,'Upper Ga'],[17,'Upper Ma']].map(([step,label])=>({offset:Number(step),label,...scalePitch(props.scale,Number(step))})))
const offset=ref(2),target=computed(()=>scalePitch(props.scale,offset.value)),key=computed(()=>['flute-tone-v1',props.bansuri?'bansuri':'carnatic',scaleId(props.scale),offset.value].join(':'))
const levels=['Very soft','Soft','Medium-soft','Medium','Comfortably fuller']
type Experiment={id:string;date:number;trials:ToneTrial[]}
const sessions=ref<Experiment[]>([]),sessionId=ref(''),trials=ref<ToneTrial[]>([]),samples=ref<TonePoint[]>([]),elapsed=ref(0),notice=ref(''),phase=ref<'ready'|'waiting'|'holding'>('ready')
const mic=useSiteMicrophone()
let release:(()=>void)|null=null,origin:number|null=null,timer:ReturnType<typeof setInterval>|null=null
const duration=5000
function load(){
 try{const raw=JSON.parse(localStorage.getItem(key.value)??'[]');sessions.value=Array.isArray(raw)?raw.filter(s=>s&&typeof s.id==='string'&&Array.isArray(s.trials)):[]}catch{sessions.value=[]}
 const latest=sessions.value[0]
 if(latest){sessionId.value=latest.id;trials.value=latest.trials}else newExperiment()
}
function newExperiment(){sessionId.value=crypto.randomUUID();trials.value=[];samples.value=[];elapsed.value=0;notice.value=''}
function selectSession(id:string){const s=sessions.value.find(x=>x.id===id);if(s){sessionId.value=s.id;trials.value=s.trials;samples.value=[];elapsed.value=0;notice.value=''}}
function persist(){
 const s={id:sessionId.value,date:Date.now(),trials:[...trials.value]}
 sessions.value=[s,...sessions.value.filter(x=>x.id!==s.id)].slice(0,12)
 try{localStorage.setItem(key.value,JSON.stringify(sessions.value));notice.value='Measurements saved in this browser.'}catch{notice.value='Measurements could not be saved; browser storage may be full.'}
}
const active=computed(()=>phase.value!=='ready')
const nextLevel=computed(()=>levels[trials.value.length]??'Complete')
const summaries=computed(()=>trials.value.map(t=>toneSummary(t)))
const best=computed(()=>bestTone(trials.value))
const dB=(v:number|null)=>v===null?'—':v.toFixed(1)+' dB'
const cents=(v:number|null)=>v===null?'—':(v>0?'+':'')+v.toFixed(1)+'¢'
function cleanup(){if(timer!==null)clearInterval(timer);timer=null;release?.();release=null;origin=null}
function cancel(){cleanup();phase.value='ready';stop();samples.value=[];elapsed.value=0}
function finish(){
 if(phase.value!=='holding')return
 const t={level:nextLevel.value,points:[...samples.value],duration}
 cleanup();phase.value='ready';stop();trials.value=[...trials.value,t];samples.value=[];elapsed.value=duration;persist()
}
function sample(f:number|null,now:number,dbfs:number,frame?:MicrophoneFrame){
 if(!active.value)return
 const error=f&&Number.isFinite(f)?1200*Math.log2(f/target.value.frequency):null
 if(phase.value==='waiting'){
  if(error===null||Math.abs(error)>150)return
  origin=now;phase.value='holding'
  timer=setInterval(()=>{if(origin!==null){elapsed.value=Math.min(duration,performance.now()-origin);if(elapsed.value>=duration)finish()}},50)
 }
 if(origin===null)return
 const at=now-origin
 if(at<duration)samples.value.push({at,dbfs,cents:error,hnr:frame?.hnr??null,clipped:frame?.clipped??false})
}
const {state,message,start,stop}=useMicrophonePitch(()=>emit('start'),false,sample)
async function begin(){
 if(active.value||trials.value.length>=levels.length)return
 notice.value='';elapsed.value=0;samples.value=[];phase.value='waiting';release=mic.requestToneAnalysis()
 await start()
}
watch(state,s=>{if(active.value&&(s==='idle'||s==='error')){const msg=s==='error'?message.value:'Microphone stopped. Try this repetition again.';cancel();notice.value=msg}},{flush:'sync'})
watch(active,v=>emit('active',v),{immediate:true})
watch(key,()=>{if(active.value)cancel();load()},{immediate:true})
onBeforeUnmount(()=>{if(active.value)cancel()})
const points=computed(()=>[...trials.value.flatMap((t,i)=>t.points.filter(p=>p.at>=500&&p.at<=t.duration-300).map(p=>({...p,trial:i+1}))),...samples.value.filter(p=>p.at>=500&&p.at<=duration-300).map(p=>({...p,trial:trials.value.length+1}))].filter(p=>p.cents!==null&&Math.abs(p.cents)<=150&&!p.clipped))
const levelsRange=computed(()=>{const v=points.value.map(p=>p.dbfs);if(!v.length)return [-60,0];const lo=Math.floor((Math.min(...v)-2)/5)*5,hi=Math.min(0,Math.ceil((Math.max(...v)+2)/5)*5);return [lo,Math.max(lo+5,hi)]})
const pitchLimit=computed(()=>Math.max(50,Math.ceil(Math.max(0,...points.value.map(p=>Math.abs(p.cents!)))/25)*25))
const hnrRange=computed(()=>{const values=points.value.flatMap(p=>p.hnr===null?[]:[p.hnr]);return values.length?[Math.floor(Math.min(0,...values)/5)*5,Math.max(10,Math.ceil(Math.max(...values)/5)*5)]:[0,40]})
const chartKinds=['pitch','hnr','map'] as const
type ChartKind=typeof chartKinds[number]
const chartTitle=(k:ChartKind)=>k==='pitch'?'Pitch error vs. RMS level':k==='hnr'?'HNR vs. RMS level':'Tone optimization map'
const chartRange=(k:ChartKind)=>k==='hnr'?hnrRange.value:[-pitchLimit.value,pitchLimit.value]
const axisLabel=(k:ChartKind)=>k==='hnr'?'HNR (dB)':'Pitch error (¢)'
const x=(v:number)=>52+Math.max(0,Math.min(1,(v-levelsRange.value[0])/(levelsRange.value[1]-levelsRange.value[0])))*290
const y=(v:number,k:ChartKind)=>190-154*Math.max(0,Math.min(1,(v-chartRange(k)[0])/(chartRange(k)[1]-chartRange(k)[0])))
const ticks=(r:number[])=>Array.from({length:5},(_,i)=>r[0]+(r[1]-r[0])*i/4)
const color=(v:number|null)=>v===null?'#99a3a0':`hsl(${Math.max(0,Math.min(1,(v-hnrRange.value[0])/(hnrRange.value[1]-hnrRange.value[0])))*110+20},65%,40%)`
const chartPoints=(k:ChartKind)=>k==='hnr'?points.value.filter(p=>p.hnr!==null):points.value
const settings=computed(()=>mic.stream.value?.getAudioTracks()[0]?.getSettings())
</script>
<template>
 <section class="tone-panel" aria-label="Tone and breath optimization">
  <header><h2>Tone &amp; Breath Optimization</h2><p>Find a clear, in-tune sound at a comfortable volume. Keep your microphone, distance, flute and input gain unchanged for all five repetitions.</p></header>
  <div class="controls"><label>Target swara<select v-model.number="offset" :disabled="active"><option v-for="note in choices" :key="note.offset" :value="note.offset">{{ note.label }} · {{ note.name }}</option></select></label><div class="reference"><strong>{{ target.frequency.toFixed(2) }} Hz</strong><ToneButton v-if="!active" :pitch="target" compact/></div><label v-if="sessions.length">Saved experiments<select :value="sessionId" :disabled="active" @change="selectSession(($event.target as HTMLSelectElement).value)"><option v-if="!sessions.some(s=>s.id===sessionId)" :value="sessionId">New experiment</option><option v-for="s in sessions" :key="s.id" :value="s.id">{{ new Date(s.date).toLocaleString() }} · {{ s.trials.length }}/5</option></select></label><button class="secondary" :disabled="active" @click="newExperiment">New experiment</button></div>
  <div class="steps"><div v-for="(level,i) in levels" :key="level" :class="{done:i<trials.length,current:i===trials.length}"><small>{{ i+1 }} · 5 s</small><strong>{{ level }}</strong><small>{{ i<trials.length?'Measured':i===trials.length?'Next':'Upcoming' }}</small></div></div>
  <div class="practice"><div><strong>{{ trials.length===5?'Experiment complete':nextLevel+' · repetition '+(trials.length+1)+' of 5' }}</strong><p role="status">{{ phase==='waiting'?'Play the selected swara to start the 5-second measurement.':phase==='holding'?'Keep the note steady; breathe normally.':notice||'Take a breath before the next repetition.' }}</p></div><button v-if="active" class="secondary" @click="cancel">Cancel repetition</button><button v-else-if="trials.length<5" @click="begin">Measure repetition</button><button v-else @click="newExperiment">Start another experiment</button><progress :value="elapsed" :max="duration" aria-label="Five-second measurement progress"/></div>
  <p v-if="settings?.autoGainControl===true||settings?.noiseSuppression===true||settings?.echoCancellation===true" class="warning">Browser microphone processing is enabled; amplitude and HNR comparisons may be less reliable.</p>
  <div v-if="trials.length" class="table-wrap"><table><thead><tr><th>Repetition</th><th>RMS level</th><th>Pitch error</th><th>HNR estimate</th><th>Coverage</th></tr></thead><tbody><tr v-for="(s,i) in summaries" :key="i" :class="{best:best?.index===i}"><td>{{ i+1 }} · {{ trials[i].level }}<span v-if="best?.index===i"> · Candidate</span></td><td>{{ s.level===null?'—':s.level.toFixed(1)+' dBFS' }}</td><td>{{ cents(s.pitchError) }}</td><td>{{ dB(s.hnr) }}</td><td>{{ Math.round(s.coverage) }}%<span v-if="s.clipped"> · Clipped</span></td></tr></tbody></table></div>
  <div v-if="best" class="recommend"><strong>Best observed candidate · {{ best.trial.level }}</strong><p>RMS range: {{ best.summary.levelRange?.map(v=>v.toFixed(1)).join(' to ') }} dBFS · median absolute pitch error {{ best.summary.absoluteError?.toFixed(1) }}¢ · HNR {{ dB(best.summary.hnr) }}.</p><small>This is the middle 50% of level measurements from the qualifying repetition with highest median HNR. Compare by ear too; this is not a universal optimal volume.</small></div>
  <p v-else-if="trials.length" class="hint">No qualifying candidate yet. Aim for at least 70% valid tone coverage, median absolute pitch error within 25¢, usable HNR and no clipping.</p>
  <div class="charts">
   <figure v-for="kind in chartKinds" :key="kind"><h3>{{ chartTitle(kind) }}</h3>
    <svg viewBox="0 0 365 225" role="img" :aria-label="chartTitle(kind)">
     <rect v-if="kind!=='hnr'" x="52" :y="y(25,kind)" width="290" :height="y(-25,kind)-y(25,kind)" fill="#e4f1e9"/>
     <g v-for="v in ticks(chartRange(kind))" :key="v"><line x1="52" x2="342" :y1="y(v,kind)" :y2="y(v,kind)" stroke="#e0e7e4"/><text x="45" :y="y(v,kind)+4" text-anchor="end">{{ Number(v.toFixed(1)) }}</text></g>
     <g v-for="v in ticks(levelsRange)" :key="v"><line :x1="x(v)" :x2="x(v)" y1="36" y2="190" stroke="#e0e7e4"/><text :x="x(v)" y="206" text-anchor="middle">{{ Number(v.toFixed(1)) }}</text></g>
     <rect v-if="best?.summary.levelRange" :x="x(best.summary.levelRange[0])" y="36" :width="Math.max(1,x(best.summary.levelRange[1])-x(best.summary.levelRange[0]))" height="154" fill="#167a65" opacity=".075"/>
     <line v-if="kind!=='hnr'" x1="52" x2="342" :y1="y(0,kind)" :y2="y(0,kind)" stroke="#85b3a5" stroke-dasharray="4 3"/>
     <circle v-for="(p,i) in chartPoints(kind)" :key="i" :cx="x(p.dbfs)" :cy="y(kind==='hnr'?p.hnr!:p.cents!,kind)" r="2.7" :fill="kind==='map'?color(p.hnr):'#168478'" opacity=".7"><title>Rep {{ p.trial }} · {{ p.dbfs.toFixed(1) }} dBFS · {{ cents(p.cents) }} · HNR {{ dB(p.hnr) }}</title></circle>
     <text v-if="!chartPoints(kind).length" x="197" y="105" text-anchor="middle">No valid measurements yet</text>
     <text x="52" y="24">{{ axisLabel(kind) }}</text><text x="197" y="221" text-anchor="middle">RMS level (dBFS)</text>
    </svg>
    <figcaption v-if="kind==='map'"><span class="gradient"/> HNR: lower → higher · grey = unknown</figcaption><figcaption v-else-if="kind==='pitch'">Green band: ±25 cents.</figcaption><figcaption v-else>Higher HNR suggests stronger periodic tone.</figcaption>
   </figure>
  </div>
  <details><summary>How measurements work</summary><p>RMS and pitch use the shared microphone frames (about 100 ms apart). HNR estimates periodic power from normalized autocorrelation at the detected pitch period. It is sensitive to unstable pitch, microphone processing and background sound. Attack/release are excluded from summaries; off-note, silent and clipped frames count against coverage. Audio level is relative to digital full scale, not sound pressure or breath pressure. Only measurements are saved; no audio is stored by this experiment.</p></details>
 </section>
</template>
<style scoped>
.tone-panel{display:grid;gap:15px;background:white;border:1px solid var(--line);border-radius:10px;padding:18px;min-width:0}.tone-panel h2,.tone-panel h3{margin:0;color:#243c38}.tone-panel h2{font-size:20px}.tone-panel h3{font-size:15px}.tone-panel p,.tone-panel small,.hint,.tone-panel figcaption,.tone-panel details{font-size:12px;color:var(--muted);line-height:1.5;margin:4px 0 0}.controls{display:flex;flex-wrap:wrap;gap:12px;align-items:end}.controls label{display:grid;gap:5px;font-size:12px;color:var(--muted)}.controls select{padding:8px;border:1px solid var(--line);border-radius:6px;background:white;color:#243c38;font:inherit;max-width:100%}.reference{display:flex;gap:8px;align-items:center;padding:5px}.tone-panel button{padding:9px 13px;border:1px solid var(--teal);border-radius:6px;background:var(--teal);color:white;font:inherit;font-size:13px}.tone-panel button.secondary{background:white;color:var(--teal)}.tone-panel button:disabled{opacity:.5}.steps{display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:5px}.steps>div{display:grid;gap:4px;border:1px solid var(--line);border-radius:6px;padding:9px 6px;background:#f8faf9}.steps strong{font-size:13px;color:#38594c}.steps .current{border-color:var(--teal);background:#e8f4ed}.steps .done{background:#eef1ef}.practice{display:grid;grid-template-columns:1fr auto;gap:8px;align-items:center;border:1px solid var(--line);border-radius:7px;padding:12px}.practice progress{grid-column:1/-1;width:100%;accent-color:var(--teal)}.practice strong,.recommend strong{color:#176d5b}.table-wrap{overflow-x:auto}table{width:100%;border-collapse:collapse;font-size:12px;text-align:left}th,td{padding:8px;border-bottom:1px solid var(--line);white-space:nowrap}th{color:var(--muted)}tr.best{background:#e8f4ed}.recommend{background:#e8f4ed;border:1px solid #b3d6c6;border-radius:7px;padding:12px}.charts{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px}.charts figure{margin:0;padding:10px;border:1px solid var(--line);border-radius:7px;min-width:0}.charts figure:last-child{grid-column:1/-1;max-width:650px;width:100%;box-sizing:border-box}.charts svg{width:100%;display:block;font-size:10px;fill:#52665e}.gradient{display:inline-block;width:45px;height:8px;background:linear-gradient(90deg,#b75a20,#168478);border-radius:3px}.warning{color:#a52b23!important}@media(max-width:650px){.tone-panel{padding:12px}.steps{grid-template-columns:repeat(2,minmax(0,1fr))}.charts{grid-template-columns:1fr}.practice{grid-template-columns:1fr}.practice progress{grid-column:1}}
</style>