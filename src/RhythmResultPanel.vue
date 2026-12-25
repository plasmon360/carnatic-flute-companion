<script setup lang="ts">
import { computed } from 'vue'
import { rowTimingToleranceMs, type RhythmResult } from './rhythmAnalysis'
const props=defineProps<{result:RhythmResult}>()
const counts=computed(()=>Object.fromEntries(['early','late','missed','on beat'].map(k=>[k,props.result.rows.filter(r=>r.timing===k).length])))
const limits=computed(()=>props.result.rows.map((_,i)=>rowTimingToleranceMs(props.result,i)))
const offsetRange=computed(()=>Math.max(150,Math.ceil(Math.max(0,...props.result.rows.map(r=>Math.abs(r.offsetMs??0)),...limits.value)/50)*50))
const left=65,right=584,center=88,halfHeight=56
const yAt=(ms:number)=>center-ms*halfHeight/offsetRange.value
const widthPerNote=computed(()=>(right-left)/Math.max(1,props.result.rows.length))
const points=computed(()=>props.result.rows.map((r,i)=>({x:left+(i+.5)*widthPerNote.value,y:yAt(r.offsetMs??0),row:r})))
const limitLabel=computed(()=>{const low=Math.min(...limits.value),high=Math.max(...limits.value);return Math.abs(low-high)<.01?'±'+Number(high.toFixed(1))+' ms':'±'+Number(low.toFixed(1))+'–'+Number(high.toFixed(1))+' ms'})
const boundary=(sign:number)=>limits.value.map((limit,i)=>{const x=left+i*widthPerNote.value,y=yAt(sign*limit);return (i===0?'M':'V')+(i===0?x+' '+y:y)+' H'+(x+widthPerNote.value)}).join(' ')
const upperBoundary=computed(()=>boundary(1)),lowerBoundary=computed(()=>boundary(-1))
const bandPath=computed(()=>{const upper=upperBoundary.value;if(!limits.value.length)return '';const bottom=[...limits.value].reverse().map((limit,i)=>{const x=right-i*widthPerNote.value,y=yAt(-limit);return (i===0?'L'+x+' '+y:'V'+y)+' H'+(x-widthPerNote.value)}).join(' ');return upper+' '+bottom+' Z'})
const legacyEstimate=computed(()=>props.result.rows.at(-1)?.timingToleranceMs===undefined&&60/props.result.bpm/props.result.subdivision<.48)
const limitText=(n:number)=>Number(n.toFixed(1))+' ms'
const signed=(n:number|null)=>n===null?'—':(n>0?'+':'')+n+' ms'
</script>
<template>
  <section class="timing-result">
    <h3>Rhythm analysis · {{ result.bpm }} BPM · {{ result.subdivision }} note(s)/beat</h3>
    <p v-if="!result.complete">Partial session — only fully elapsed note slots are scored.</p>
    <template v-if="result.rows.length">
      <div class="metrics"><div><small>Timing score</small><strong>{{ result.timingScore }}%</strong><small>Notes started on the beat</small></div><div><small>Pitch score</small><strong>{{ result.pitchScore }}%</strong><small>Time within pitch tolerance</small></div><div><small>Mean timing error</small><strong>{{ result.meanErrorMs===null?'—':result.meanErrorMs+' ms' }}</strong><small>Matched note attacks only</small></div></div>
      <div class="summary"><span>On beat: {{ counts['on beat'] }}</span><span>Early: {{ counts.early }}</span><span>Late: {{ counts.late }}</span><span>Missed: {{ counts.missed }}</span></div>
      <div class="timing-legend"><span class="band-key"></span><strong>Accepted timing: {{ limitLabel }}</strong><span>Green = on beat · Amber = early or late</span></div>
      <svg viewBox="0 0 600 176" role="img" aria-label="Timing offsets per note, with dashed green early and late acceptance boundaries and a shaded on-beat zone">
        <text x="8" y="17" font-size="11" fill="#64748b">Late (+)</text><text x="8" y="165" font-size="11" fill="#64748b">Early (−)</text>
        <path :d="bandPath" fill="#e0f2e8"/>
        <line :x1="left" :x2="right" :y1="yAt(offsetRange)" :y2="yAt(offsetRange)" stroke="#e2e8e5"/>
        <line :x1="left" :x2="right" :y1="yAt(-offsetRange)" :y2="yAt(-offsetRange)" stroke="#e2e8e5"/>
        <text :x="left-6" :y="yAt(offsetRange)+3" text-anchor="end" font-size="10" fill="#64748b">+{{ offsetRange }}</text>
        <text :x="left-6" :y="yAt(-offsetRange)+3" text-anchor="end" font-size="10" fill="#64748b">−{{ offsetRange }}</text>
        <path :d="upperBoundary" fill="none" stroke="#27866b" stroke-width="1.5" stroke-dasharray="5 3"/>
        <path :d="lowerBoundary" fill="none" stroke="#27866b" stroke-width="1.5" stroke-dasharray="5 3"/>
        <text v-if="limits.length&&center-yAt(limits[0])>=11&&yAt(limits[0])-yAt(offsetRange)>=10" :x="left-6" :y="yAt(limits[0])+3" text-anchor="end" font-size="10" fill="#217a64">+{{ Number(limits[0].toFixed(1)) }}</text>
        <text v-if="limits.length&&center-yAt(limits[0])>=11&&yAt(limits[0])-yAt(offsetRange)>=10" :x="left-6" :y="yAt(-limits[0])+3" text-anchor="end" font-size="10" fill="#217a64">−{{ Number(limits[0].toFixed(1)) }}</text>
        <line :x1="left" :x2="right" :y1="center" :y2="center" stroke="#64748b" stroke-width="1"/><text :x="left-6" :y="center+3" text-anchor="end" font-size="10" fill="#64748b">0 ms</text>
        <g v-for="(p,i) in points" :key="i"><title>{{ p.row.label }}: {{ p.row.timing }} {{ signed(p.row.offsetMs) }} (accepted ±{{ limitText(limits[i]) }})</title><template v-if="p.row.offsetMs!==null"><line :x1="p.x" :x2="p.x" :y1="center" :y2="p.y" stroke="#8eaba5"/><circle :cx="p.x" :cy="p.y" r="3.5" :fill="p.row.timing==='on beat'?'#217a64':'#b56b24'"/></template><text v-else :x="p.x" :y="center+4" text-anchor="middle" fill="#a64b4b" font-size="12">×</text></g>
      </svg>
      <p>Within the shaded band = on beat. Above = late; below = early. Crosses are missed notes, not zero timing error. Limits tighten for shorter note slots.</p>
      <p v-if="legacyEstimate">Older recording: the last note's timing limit is estimated from the tempo and subdivision.</p>
      <details><summary>Note-by-note timing</summary><div class="table-scroll"><table><thead><tr><th>Note</th><th>Beat</th><th>Offset</th><th>Timing</th><th>Accepted</th><th>Pitch</th></tr></thead><tbody><tr v-for="(r,i) in result.rows" :key="i"><td>{{ r.label }}</td><td>{{ Number(r.beat.toFixed(2)) }}</td><td>{{ signed(r.offsetMs) }}</td><td>{{ r.timing }}</td><td>±{{ limitText(limits[i]) }}</td><td>{{ r.pitchPercent }}%</td></tr></tbody></table></div></details>
      <p>Timing is estimated from the recorded flute pitch changes and note attacks. Repeated notes need a brief release. Very early/late or wrong-pitch notes may be marked missed.</p>
    </template>
    <p v-else>No complete note slots were recorded.</p>
  </section>
</template>
<style scoped>
.timing-result{display:grid;gap:10px;padding:12px;border:1px solid var(--line);border-radius:8px;background:#f8faf9}.timing-result h3{font-size:15px;margin:0;color:#243c38}.metrics{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:7px}.metrics>div{padding:10px;border:1px solid var(--line);border-radius:6px;background:white;display:grid;gap:4px}.metrics strong{font-size:22px;color:var(--teal)}.metrics small,.timing-result p{font-size:11px;color:var(--muted);margin:0}.summary{display:flex;flex-wrap:wrap;gap:12px;font-size:12px;color:#405a56}.timing-result svg{width:100%;background:white;border:1px solid var(--line);border-radius:6px}.timing-legend{display:flex;align-items:center;gap:6px 9px;flex-wrap:wrap;font-size:12px;color:#405a56}.timing-legend>span:last-child{font-size:11px;color:var(--muted)}.band-key{width:20px;height:11px;background:#e0f2e8;border-top:1px dashed #27866b;border-bottom:1px dashed #27866b;display:inline-block}.table-scroll{overflow:auto}.timing-result table{width:100%;font-size:12px;border-collapse:collapse}.timing-result td,.timing-result th{padding:6px;text-align:left;border-bottom:1px solid var(--line)}.timing-result summary{cursor:pointer;font-size:13px;color:var(--teal)}@media(max-width:500px){.metrics strong{font-size:17px}.metrics>div{padding:6px}}
</style>