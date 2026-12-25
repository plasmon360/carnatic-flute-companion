<script setup lang="ts">
import { computed } from 'vue'
import type { RhythmResult } from './rhythmAnalysis'
const props=defineProps<{result:RhythmResult}>()
const counts=computed(()=>Object.fromEntries(['early','late','missed','on beat'].map(k=>[k,props.result.rows.filter(r=>r.timing===k).length])))
const offsetRange=computed(()=>Math.max(150,...props.result.rows.map(r=>Math.abs(r.offsetMs??0))))
const points=computed(()=>props.result.rows.map((r,i)=>({x:24+(i+.5)*552/Math.max(1,props.result.rows.length),y:64-(r.offsetMs??0)*44/offsetRange.value,row:r})))
const signed=(n:number|null)=>n===null?'—':(n>0?'+':'')+n+' ms'
</script>
<template>
  <section class="timing-result">
    <h3>Rhythm analysis · {{ result.bpm }} BPM · {{ result.subdivision }} note(s)/beat</h3>
    <p v-if="!result.complete">Partial session — only fully elapsed note slots are scored.</p>
    <template v-if="result.rows.length">
      <div class="metrics"><div><small>Timing score</small><strong>{{ result.timingScore }}%</strong><small>Notes started on the beat</small></div><div><small>Pitch score</small><strong>{{ result.pitchScore }}%</strong><small>Time within pitch tolerance</small></div><div><small>Mean timing error</small><strong>{{ result.meanErrorMs===null?'—':result.meanErrorMs+' ms' }}</strong><small>Matched note attacks only</small></div></div>
      <div class="summary"><span>On beat: {{ counts['on beat'] }}</span><span>Early: {{ counts.early }}</span><span>Late: {{ counts.late }}</span><span>Missed: {{ counts.missed }}</span></div>
      <svg viewBox="0 0 600 128" role="img" aria-label="Timing offsets per note: late above the beat line, early below it, and missed notes marked with crosses">
        <text x="4" y="14" font-size="10" fill="#64748b">Late +{{ offsetRange }} ms</text><text x="4" y="122" font-size="10" fill="#64748b">Early −{{ offsetRange }} ms</text>
        <line x1="24" x2="576" y1="64" y2="64" stroke="#88a8a0" stroke-dasharray="4 3"/><text x="4" y="60" font-size="10" fill="#64748b">0</text>
        <g v-for="(p,i) in points" :key="i"><title>{{ p.row.label }}: {{ p.row.timing }} {{ signed(p.row.offsetMs) }}</title><template v-if="p.row.offsetMs!==null"><line :x1="p.x" :x2="p.x" y1="64" :y2="p.y" stroke="#8eaba5"/><circle :cx="p.x" :cy="p.y" r="3.5" :fill="p.row.timing==='on beat'?'#217a64':'#b56b24'"/></template><text v-else :x="p.x" y="68" text-anchor="middle" fill="#a64b4b" font-size="12">×</text></g>
      </svg>
      <p>Each dot is one detected attack. Crosses are missed notes, not zero timing error.</p>
      <details><summary>Note-by-note timing</summary><div class="table-scroll"><table><thead><tr><th>Note</th><th>Beat</th><th>Offset</th><th>Timing</th><th>Pitch</th></tr></thead><tbody><tr v-for="(r,i) in result.rows" :key="i"><td>{{ r.label }}</td><td>{{ Number(r.beat.toFixed(2)) }}</td><td>{{ signed(r.offsetMs) }}</td><td>{{ r.timing }}</td><td>{{ r.pitchPercent }}%</td></tr></tbody></table></div></details>
      <p>Timing is estimated from the recorded flute pitch changes and note attacks. Repeated notes need a brief release. Very early/late or wrong-pitch notes may be marked missed.</p>
    </template>
    <p v-else>No complete note slots were recorded.</p>
  </section>
</template>
<style scoped>
.timing-result{display:grid;gap:10px;padding:12px;border:1px solid var(--line);border-radius:8px;background:#f8faf9}.timing-result h3{font-size:15px;margin:0;color:#243c38}.metrics{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:7px}.metrics>div{padding:10px;border:1px solid var(--line);border-radius:6px;background:white;display:grid;gap:4px}.metrics strong{font-size:22px;color:var(--teal)}.metrics small,.timing-result p{font-size:11px;color:var(--muted);margin:0}.summary{display:flex;flex-wrap:wrap;gap:12px;font-size:12px;color:#405a56}.timing-result svg{width:100%;background:white;border:1px solid var(--line);border-radius:6px}.table-scroll{overflow:auto}.timing-result table{width:100%;font-size:12px;border-collapse:collapse}.timing-result td,.timing-result th{padding:6px;text-align:left;border-bottom:1px solid var(--line)}.timing-result summary{cursor:pointer;font-size:13px;color:var(--teal)}@media(max-width:500px){.metrics strong{font-size:17px}.metrics>div{padding:6px}}
</style>