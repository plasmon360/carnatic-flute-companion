<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { practiceProgress } from './longNoteProgress'
import type { PracticeSession } from './longNoteSessions'

const props=defineProps<{sessions:readonly PracticeSession[];selected:PracticeSession}>()
const all=computed(()=>practiceProgress(props.sessions,props.selected))
const durations=computed(()=>[...new Set(all.value.filter(p=>p.score!==null).map(p=>p.targetSeconds))].sort((a,b)=>a-b))
const duration=ref(props.selected.targetMs/1000)
watch(()=>props.selected.id,()=>{duration.value=props.selected.targetMs/1000})
const scorePoints=computed(()=>all.value.filter(p=>p.targetSeconds===duration.value&&p.score!==null))
const range=ref(30)
const visible=computed(()=>range.value===0?all.value:all.value.slice(-range.value))
const scores=computed(()=>range.value===0?scorePoints.value:scorePoints.value.slice(-range.value))
const bestTone=computed(()=>Math.max(0,...all.value.map(p=>p.longestTone)))
const bestInTune=computed(()=>Math.max(0,...all.value.map(p=>p.longestInTune)))
const delta=computed(()=>scores.value.length<2?null:scores.value.at(-1)!.score!-scores.value[0].score!)
const durationTop=computed(()=>{
  const max=Math.max(1,...visible.value.flatMap(p=>[p.targetSeconds,p.longestTone]))
  const step=max<=10?2:max<=20?5:max<=40?10:15
  return Math.ceil(max/step)*step
})
const bounds={left:45,right:688,top:18,bottom:158}
const x=(i:number,n:number)=>n===1?(bounds.left+bounds.right)/2:bounds.left+(bounds.right-bounds.left)*i/Math.max(1,n-1)
const y=(v:number,max:number)=>bounds.bottom-(bounds.bottom-bounds.top)*v/max
const path=(values:number[],top:number)=>values.map((v,i)=>(i===0?'M':'L')+x(i,values.length).toFixed(2)+' '+y(v,top).toFixed(2)).join(' ')
const ticks=(top:number)=>Array.from({length:5},(_,i)=>top*i/4)
const labelIndices=(n:number)=>n<=1?[0]:[...new Set(Array.from({length:Math.min(4,n)},(_,i)=>Math.round(i*(n-1)/(Math.min(4,n)-1))))]
const shortDate=(at:number)=>new Date(at).toLocaleDateString(undefined,{month:'short',day:'numeric'})
const time=(at:number)=>new Date(at).toLocaleTimeString(undefined,{hour:'numeric',minute:'2-digit'})
const fullDate=(at:number)=>new Date(at).toLocaleString()
const fmt=(v:number)=>v.toFixed(1)
</script>

<template>
  <section v-if="all.length" class="progress-panel" aria-label="Long note improvement over time">
    <div class="progress-heading"><div><h3>Improvement over time</h3><p>{{ selected.note }} · {{ selected.instrument }} · {{ all.length }} saved {{ all.length===1?'session':'sessions' }}</p></div>
      <label>Show <select v-model.number="range"><option :value="10">Last 10</option><option :value="30">Last 30</option><option :value="0">All sessions</option></select></label>
    </div>
    <div class="milestones">
      <div><span>Longest detected hold</span><strong>{{ fmt(bestTone) }} s</strong><small>Personal best, all sessions</small></div>
      <div><span>Longest in-tune hold</span><strong>{{ fmt(bestInTune) }} s</strong><small>Personal best, within ±25¢</small></div>
    </div>
    <div class="trend-chart">
      <div class="chart-heading"><h4>Hold duration</h4><small>Across all practice lengths</small></div>
      <div class="chart-key"><span class="tone">Detected pitch</span><span class="tune">In tune (±25¢)</span><span class="target">Target duration</span></div>
      <svg viewBox="0 0 710 205" role="img" aria-label="Longest uninterrupted detected tone and longest in-tune hold by session, compared with target duration">
        <g v-for="tick in ticks(durationTop)" :key="tick"><line :x1="bounds.left" :x2="bounds.right" :y1="y(tick,durationTop)" :y2="y(tick,durationTop)" stroke="#dce5e3"/><text :x="bounds.left-8" :y="y(tick,durationTop)+4" text-anchor="end">{{ Number(tick.toFixed(1)) }}s</text></g>
        <path :d="path(visible.map(p=>p.targetSeconds),durationTop)" fill="none" stroke="#9ca8af" stroke-width="1.8" stroke-dasharray="5 4"/>
        <path :d="path(visible.map(p=>p.longestTone),durationTop)" fill="none" stroke="#426aa6" stroke-width="2.5"/>
        <path :d="path(visible.map(p=>p.longestInTune),durationTop)" fill="none" stroke="#126c60" stroke-width="2.5"/>
        <g v-for="(p,i) in visible" :key="p.id">
          <circle :cx="x(i,visible.length)" :cy="y(p.targetSeconds,durationTop)" r="2.5" fill="#9ca8af"/>
          <circle :cx="x(i,visible.length)" :cy="y(p.longestTone,durationTop)" r="4" fill="#426aa6"><title>{{ fullDate(p.at) }} · {{ fmt(p.longestTone) }}s detected pitch · goal {{ p.targetSeconds }}s</title></circle>
          <circle :cx="x(i,visible.length)" :cy="y(p.longestInTune,durationTop)" r="3.5" fill="#126c60"><title>{{ fullDate(p.at) }} · {{ fmt(p.longestInTune) }}s in tune</title></circle>
        </g>
        <g v-for="i in labelIndices(visible.length)" :key="i" v-show="visible[i]"><text :x="x(i,visible.length)" y="178" :text-anchor="i===0&&visible.length>1?'start':i===visible.length-1&&visible.length>1?'end':'middle'">{{ shortDate(visible[i].at) }}</text><text :x="x(i,visible.length)" y="193" :text-anchor="i===0&&visible.length>1?'start':i===visible.length-1&&visible.length>1?'end':'middle'" class="chart-time">{{ time(visible[i].at) }}</text></g>
      </svg>
    </div>
    <div class="trend-chart">
      <div class="chart-heading"><h4>Practice score</h4><label>Hold length <select v-model.number="duration"><option v-if="!durations.includes(duration)" :value="duration">{{ duration }} s</option><option v-for="d in durations" :key="d" :value="d">{{ d }} s</option></select></label></div>
      <p v-if="scores.length===0">Complete a {{ duration }}-second session to see its score trend.</p>
      <template v-else>
        <div class="score-change"><strong>{{ scores.at(-1)?.score }}/100</strong><span>Latest average</span><span v-if="delta!==null" :class="{positive:delta>0,negative:delta<0}">{{ delta>0?'+':'' }}{{ delta }} points over shown sessions</span></div>
        <svg viewBox="0 0 710 205" role="img" aria-label="Average score across sessions with the same target hold duration">
          <g v-for="tick in ticks(100)" :key="tick"><line :x1="bounds.left" :x2="bounds.right" :y1="y(tick,100)" :y2="y(tick,100)" stroke="#dce5e3"/><text :x="bounds.left-8" :y="y(tick,100)+4" text-anchor="end">{{ tick }}</text></g>
          <path :d="path(scores.map(p=>p.score??0),100)" fill="none" stroke="#126c60" stroke-width="2.5"/>
          <g v-for="(p,i) in scores" :key="p.id"><circle :cx="x(i,scores.length)" :cy="y(p.score??0,100)" r="4" fill="#126c60"><title>{{ fullDate(p.at) }} · {{ p.score }}/100</title></circle></g>
          <g v-for="i in labelIndices(scores.length)" :key="i"><text :x="x(i,scores.length)" y="178" :text-anchor="i===0&&scores.length>1?'start':i===scores.length-1&&scores.length>1?'end':'middle'">{{ shortDate(scores[i].at) }}</text><text :x="x(i,scores.length)" y="193" :text-anchor="i===0&&scores.length>1?'start':i===scores.length-1&&scores.length>1?'end':'middle'" class="chart-time">{{ time(scores[i].at) }}</text></g>
        </svg>
      </template>
      <p>Scores compare the same note and duration. Hold duration tracks actual continuous pitch, not merely your selected target. Each point represents one session in chronological order.</p>
    </div>
  </section>
</template>

<style scoped>
.progress-panel{display:grid;gap:12px;border:1px solid var(--line);border-radius:9px;padding:14px;min-width:0}.progress-heading,.chart-heading{display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap}.progress-panel h3,.progress-panel h4{margin:0;color:#243c38}.progress-panel h3{font-size:17px}.progress-panel h4{font-size:15px}.progress-panel p,.progress-panel small,.progress-panel label{font-size:12px;color:var(--muted);margin:3px 0 0}.progress-panel label{display:flex;align-items:center;gap:6px}.progress-panel select{font:inherit;padding:7px;border:1px solid var(--line);border-radius:6px;background:white;color:#243c38}.milestones{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px}.milestones div{display:grid;gap:4px;padding:10px;background:#f5f8f7;border:1px solid var(--line);border-radius:7px}.milestones span{font-size:13px;color:var(--muted)}.milestones strong{font-size:25px;color:var(--teal)}.trend-chart{display:grid;gap:8px;border-top:1px solid var(--line);padding-top:12px}.chart-key{display:flex;flex-wrap:wrap;gap:8px 16px;font-size:12px;color:#405a56}.chart-key span{display:flex;align-items:center;gap:5px}.chart-key span:before{content:'';width:16px;border-top:3px solid #426aa6}.chart-key .tune:before{border-color:#126c60}.chart-key .target:before{border-top:2px dashed #9ca8af}.trend-chart svg{width:100%;display:block;font-size:12px;fill:#526d66;overflow:visible}.chart-time{font-size:10px}.score-change{display:flex;align-items:baseline;gap:8px 12px;flex-wrap:wrap;font-size:12px;color:var(--muted)}.score-change strong{color:var(--teal);font-size:22px}.score-change .positive{color:#126c60;font-weight:650}.score-change .negative{color:#a04b36}@media(max-width:580px){.progress-panel{padding:10px}.trend-chart svg{font-size:15px}.chart-time{font-size:13px}}
</style>