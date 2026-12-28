<script setup lang="ts">
import {computed,ref,shallowRef,watch} from 'vue'
import {useSiteMicrophone} from './useMicrophonePitch'
import {noteAt} from './swaras'
import {relativeSemitones,pitchGraphRange,pitchGraphRows,pitchGraphSegments,type PitchGraphSample} from './pitchGraph'
const props=defineProps<{tonic:number;octave:number;bansuri?:boolean}>()
const {state,frame}=useSiteMicrophone()
const windowSeconds=ref(30),history=shallowRef<PitchGraphSample[]>([]),elapsed=ref(0)
let origin:number|null=null
function clear(){history.value=[];origin=null;elapsed.value=0}
watch(state,s=>{if(s==='requesting')clear()})
const sa=computed(()=>noteAt(props.tonic,props.octave,0).frequency)
watch(frame,f=>{
  if(!f||state.value!=='listening')return
  origin??=f.timestamp
  elapsed.value=Math.max(0,(f.timestamp-origin)/1000)
  const sample={time:elapsed.value,offset:relativeSemitones(f.frequency,sa.value)}
  history.value=[...history.value.filter(p=>p.time>=elapsed.value-60),sample]
})
const end=computed(()=>Math.max(windowSeconds.value,elapsed.value)),start=computed(()=>end.value-windowSeconds.value)
const visible=computed(()=>history.value.filter(p=>p.time>=start.value&&p.time<=end.value))
const range=computed(()=>pitchGraphRange(visible.value))
const rows=computed(()=>pitchGraphRows(props.tonic,props.octave,!!props.bansuri,range.value.low,range.value.high))
const width=1060,left=210,right=842,top=32,rowHeight=22
const bottom=computed(()=>top+(range.value.high-range.value.low+1)*rowHeight)
const height=computed(()=>bottom.value+42)
const x=(time:number)=>left+(time-start.value)/windowSeconds.value*(right-left)
const y=(offset:number)=>top+(range.value.high-offset+.5)*rowHeight
const ticks=computed(()=>{const step=windowSeconds.value===10?2:windowSeconds.value===30?5:10;const list:number[]=[];for(let t=Math.ceil(start.value/step)*step;t<=end.value;t+=step)list.push(t);return list})
const segments=computed(()=>pitchGraphSegments(visible.value).map(segment=>({points:segment.map(p=>x(p.time).toFixed(2)+','+y(p.offset).toFixed(2)).join(' '),single:segment.length===1?segment[0]:null})))
</script>
<template>
  <section class="pitch-history" aria-label="Live pitch over time">
    <div class="chart-header">
      <div><h2>Live pitch over time</h2><p>Continuous pitch between notes shows how sharp or flat you are.</p></div>
      <div class="chart-controls"><label>Time window <select v-model.number="windowSeconds"><option :value="10">10 sec</option><option :value="30">30 sec</option><option :value="60">60 sec</option></select></label><button type="button" @click="clear">Clear graph</button></div>
    </div>
    <div class="pitch-plot" tabindex="0" aria-label="Scrollable pitch graph with swara and Western note labels">
      <svg :viewBox="'0 0 '+width+' '+height" role="img" aria-label="Pitch against elapsed seconds, Indian swaras and Western notes on both sides">
        <defs><clipPath id="live-pitch-clip"><rect :x="left" :y="top" :width="right-left" :height="bottom-top"/></clipPath></defs>
        <text :x="left-82" y="18" text-anchor="end" class="axis-heading">Indian swara</text>
        <text :x="left-12" y="18" text-anchor="end" class="axis-heading">Western</text>
        <text :x="right+12" y="18" class="axis-heading">Western</text>
        <text :x="right+82" y="18" class="axis-heading">Indian swara</text>
        <rect :x="left" :y="top" :width="right-left" :height="bottom-top" fill="#fbfdfc"/>
        <g v-for="row in rows" :key="row.offset">
          <rect v-if="row.isSa" :x="left" :y="y(row.offset)-rowHeight/2" :width="right-left" :height="rowHeight" fill="#e4f2ea"/>
          <line :x1="left" :x2="right" :y1="y(row.offset)" :y2="y(row.offset)" :stroke="row.isSa?'#8ab5a6':'#e3ebe7'" :stroke-width="row.isSa?1.5:1"/>
          <text :x="left-82" :y="y(row.offset)+4" text-anchor="end" :class="['axis-note',{sa:row.isSa}]">{{ row.swara }}</text>
          <text :x="left-12" :y="y(row.offset)+4" text-anchor="end" :class="['axis-note',{sa:row.isSa}]">{{ row.western }}</text>
          <text :x="right+12" :y="y(row.offset)+4" :class="['axis-note',{sa:row.isSa}]">{{ row.western }}</text>
          <text :x="right+82" :y="y(row.offset)+4" :class="['axis-note',{sa:row.isSa}]">{{ row.swara }}</text>
        </g>
        <g v-for="t in ticks" :key="t"><line :x1="x(t)" :x2="x(t)" :y1="top" :y2="bottom" stroke="#d9e5e0" stroke-dasharray="3 4"/><text :x="x(t)" :y="bottom+18" text-anchor="middle" class="axis-note">{{ t }}</text></g>
        <rect :x="left" :y="top" :width="right-left" :height="bottom-top" stroke="#bfcfc9" fill="none"/>
        <g clip-path="url(#live-pitch-clip)" stroke="#106f61" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" fill="none">
          <template v-for="(s,i) in segments" :key="i"><circle v-if="s.single" :cx="x(s.single.time)" :cy="y(s.single.offset)" r="2" fill="#106f61"/><polyline v-else :points="s.points"/></template>
        </g>
        <text v-if="!segments.length" :x="(left+right)/2" :y="(top+bottom)/2" text-anchor="middle" class="empty-label">{{ state==='listening'?'Play a clear note to begin':'Start the microphone to see your pitch' }}</text>
        <text :x="(left+right)/2" :y="bottom+35" text-anchor="middle" class="axis-heading">Elapsed time (seconds)</text>
      </svg>
    </div>
    <p class="chart-caption"><span class="trace-key"></span>Detected pitch <span class="sa-key"></span>Sa across octaves <span>Gaps = no detected pitch · {{ elapsed.toFixed(1) }} s elapsed</span></p>
  </section>
</template>
<style scoped>
.pitch-history{display:grid;gap:10px;border:1px solid var(--line);border-radius:9px;padding:14px;margin-bottom:18px;min-width:0;background:white}.chart-header{display:flex;justify-content:space-between;align-items:center;gap:12px;flex-wrap:wrap}.chart-header h2{font-size:17px;color:#243c38;margin:0 0 4px}.chart-header p,.chart-caption{font-size:12px;color:var(--muted);margin:0}.chart-controls{display:flex;gap:8px;align-items:center;flex-wrap:wrap}.chart-controls label{display:flex;gap:6px;align-items:center;font-size:12px;color:var(--muted)}.chart-controls select,.chart-controls button{font:inherit;font-size:12px;border:1px solid var(--line);border-radius:6px;padding:7px 9px;background:white;color:#244b44}.pitch-plot{overflow-x:auto;border-radius:6px}.pitch-plot svg{display:block;width:100%;min-width:800px;height:auto;max-height:1000px}.axis-heading{font-size:13px;fill:#385f56;font-weight:650}.axis-note{font-size:12px;fill:#4e6460}.axis-note.sa{fill:#176d5b;font-weight:700}.empty-label{font-size:14px;fill:#627974;paint-order:stroke;stroke:white;stroke-width:5px}.chart-caption{display:flex;align-items:center;gap:6px 10px;flex-wrap:wrap}.trace-key{width:20px;height:2px;background:#106f61}.sa-key{width:16px;height:10px;background:#e4f2ea;border:1px solid #8ab5a6}
</style>
