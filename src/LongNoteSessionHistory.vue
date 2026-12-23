<script setup lang="ts">
import { computed, onMounted, onBeforeUnmount, ref, shallowRef, watch } from 'vue'
import { listSessions, deleteSession, type PracticeSession } from './longNoteSessions'
import { sessionAnalytics } from './longNoteScore'

const props=defineProps<{ revision:number; live:boolean }>()
const sessions=shallowRef<PracticeSession[]>([])
const selectedId=ref('')
const error=ref('')
const audioUrl=ref('')
const selected=computed(()=>sessions.value.find(s=>s.id===selectedId.value))
const summaries=computed(()=>sessions.value.map(s=>({session:s,...sessionAnalytics(s.attempts,s.targetMs)})))
const details=computed(()=>summaries.value.find(s=>s.session.id===selectedId.value))
const trend=computed(()=>summaries.value.filter(s=>selected.value && s.session.instrument===selected.value.instrument && Math.abs(s.session.frequency-selected.value.frequency)<0.01 && s.session.targetMs===selected.value.targetMs && s.average!==null).slice(0,8).reverse())
const date=(n:number)=>new Date(n).toLocaleString([], {dateStyle:'medium',timeStyle:'short'})
const fmt=(n:number|null,unit:string)=>n===null?'—':n.toFixed(1)+unit
let generation=0
async function refresh(){
  const request=++generation
  try{
    const list=await listSessions()
    if(request!==generation)return
    sessions.value=list
    if(!list.some(s=>s.id===selectedId.value)) selectedId.value=list[0]?.id??''
    error.value=''
  }catch{if(request===generation) error.value='Could not load local session history.'}
}
watch(()=>props.revision,()=>{selectedId.value='';void refresh()})
onMounted(refresh)
function clearUrl(){if(audioUrl.value)URL.revokeObjectURL(audioUrl.value);audioUrl.value=''}
watch([selected,()=>props.live],()=>{clearUrl();if(!props.live&&selected.value?.audio)audioUrl.value=URL.createObjectURL(selected.value.audio)})
onBeforeUnmount(()=>{generation++;clearUrl()})
async function remove(){
  if(!selected.value||!window.confirm('Delete this saved session and its recording?'))return
  try{await deleteSession(selected.value.id);await refresh()}catch{error.value='Could not delete this session.'}
}
const downloadName=computed(()=>{const mime=selected.value?.audio?.type??'';const ext=mime.includes('mp4')?'m4a':mime.includes('ogg')?'ogg':'webm';return 'flute-session-'+(selected.value?.id??'audio')+'.'+ext})
</script>

<template>
  <section class="saved-history">
    <header><h2>Session history</h2><small>Stored on this device</small></header>
    <p v-if="error" role="alert">{{ error }}</p>
    <p v-if="!sessions.length&&!error">Complete a practice session to start tracking your progress.</p>
    <template v-if="sessions.length">
      <label>Saved session
        <select v-model="selectedId" :disabled="live">
          <option v-for="s in summaries" :key="s.session.id" :value="s.session.id">{{ date(s.session.startedAt) }} · {{ s.session.note }} · {{ s.session.targetMs/1000 }}s · {{ s.average===null?'Partial':s.average+'/100' }}</option>
        </select>
      </label>
      <template v-if="selected&&details">
        <div class="session-stats">
          <article><span>Average score</span><strong>{{ details.average??'—' }}<small>/100</small></strong></article>
          <article><span>Best score</span><strong>{{ details.best??'—' }}<small>/100</small></strong></article>
          <article><span>Completed holds</span><strong>{{ details.completed }}<small>{{ selected.repetitions?' / '+selected.repetitions:'' }}</small></strong></article>
          <article><span>Detected tone</span><strong>{{ details.voicedSeconds.toFixed(1) }}<small> s</small></strong></article>
        </div>
        <div v-if="audioUrl" class="audio"><label>Session recording (includes breaks)</label><audio :src="audioUrl" controls preload="metadata"></audio><a :href="audioUrl" :download="downloadName">Download audio</a></div>
        <p v-else-if="!live">No audio recording for this session.</p>
        <div v-if="trend.length" class="trend">
          <h3>Progress · same note and hold duration</h3>
          <div class="trend-row" v-for="item in trend" :key="item.session.id">
            <span>{{ new Date(item.session.startedAt).toLocaleDateString() }}</span><progress :value="item.average??0" max="100" :aria-label="'Session score '+item.average"></progress><strong>{{ item.average }}/100</strong>
          </div>
        </div>
        <div class="table-scroll"><table>
          <thead><tr><th>Hold</th><th>Score</th><th>In tune</th><th>Pitch SD</th><th>Level SD</th><th>Coverage</th></tr></thead>
          <tbody><tr v-for="row in details.rows" :key="row.id"><td>{{ row.id }}{{row.complete?'':' (partial)'}}</td><td><strong>{{ row.score }}</strong></td><td>{{ row.accuracy.toFixed(0) }}%</td><td>{{ fmt(row.pitchSdCents,'¢') }}</td><td>{{ fmt(row.levelSdDb,' dB') }}</td><td>{{ row.coverage.toFixed(0) }}%</td></tr></tbody>
        </table></div>
        <p>Session averages use completed holds only. In-tune percentage here measures detected pitch; coverage measures the full intended duration.</p>
        <button type="button" :disabled="live" @click="remove">Delete selected session</button>
      </template>
    </template>
  </section>
</template>

<style scoped>
.saved-history{display:grid;gap:12px;border-top:1px solid var(--line);padding-top:18px}.saved-history header{display:flex;align-items:baseline;justify-content:space-between;gap:8px;flex-wrap:wrap}.saved-history h2,.saved-history h3{margin:0;color:#243c38;font-size:18px}.saved-history h3{font-size:14px}.saved-history p,.saved-history small,.saved-history label{margin:0;color:var(--muted);font-size:13px}.saved-history label{display:grid;gap:6px}.saved-history select{max-width:100%;padding:9px;border:1px solid var(--line);border-radius:6px;background:white;font:inherit;color:#243c38}.session-stats{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:8px}.session-stats article{display:grid;gap:4px;padding:10px;border:1px solid var(--line);border-radius:7px;background:#f5f8f7}.session-stats span{font-size:12px;color:var(--muted)}.session-stats strong{font-size:23px;color:var(--teal);white-space:nowrap}.audio,.trend{display:grid;gap:8px}.audio audio{width:100%;max-width:440px}.audio a{font-size:13px;color:var(--teal)}.trend-row{display:grid;grid-template-columns:100px 1fr 60px;gap:10px;align-items:center;font-size:13px;color:#405a56}.trend-row progress{width:100%;accent-color:var(--teal)}.table-scroll{overflow:auto}table{border-collapse:collapse;width:100%;font-size:13px;white-space:nowrap}td,th{text-align:left;padding:9px;border-bottom:1px solid var(--line)}th{color:var(--muted);font-size:12px}td strong{color:var(--teal)}.saved-history button{justify-self:start;background:white;border:1px solid var(--line);border-radius:6px;padding:8px;color:#8b3531;font:inherit;font-size:13px}.saved-history button:disabled{opacity:.5}@media(max-width:670px){.session-stats{grid-template-columns:repeat(2,minmax(0,1fr))}}
</style>