<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { scalePitch, type FluteScale } from './fluteScale'
import { ragas, instrumentRagas, isBansuriRaga } from './fingeringChart'
import { basicExercises, exercises, readPracticeLog, isAttempt, entryTargets, practiceSettings, difficultyFor, deletePracticeEntry, attemptNotes, summarizeAttempt, type PracticeLogEntry, type PracticeResult, type ExerciseId, type PracticeRaga } from './guidedPractice'
import { saraliExercises } from './sarali'
import { readCustomExercises, type CustomExercise } from './customExercises'
import { summarizeProgress, filterPracticeLog } from './progress'

const props=defineProps<{scale:FluteScale; bansuri?:boolean}>()
const sa=computed(()=>scalePitch(props.scale))
const log = ref(readPracticeLog({getItem:key=>localStorage.getItem(key)}))
const customList=computed(()=>{
  const items=new Map<string,CustomExercise>(readCustomExercises(localStorage).map(c=>[c.id,c]))
  for(const e of log.value)if(e.custom)items.set(e.custom.id,e.custom)
  return [...items.values()]
})
const raga = ref<PracticeRaga|'all'>('all')
const exercise = ref<ExerciseId|'all'>('all')
const entries = computed(()=>filterPracticeLog(log.value.filter(e=>isBansuriRaga(e.raga)===!!props.bansuri),raga.value,exercise.value,props.scale))
const completed = computed(()=>entries.value.filter((e):e is PracticeResult=>!isAttempt(e)))
const totalTime = computed(()=>entries.value.reduce((sum,e)=>sum+e.durationMs,0))
const selected = ref<PracticeLogEntry|null>(null)
const selectedNotes = computed(()=>selected.value ? (isAttempt(selected.value) ? attemptNotes(selected.value) : selected.value.notes) : [])
const selectedPitches = computed(()=>selected.value ? entryTargets(selected.value) : [])
const selectedMetrics = computed(()=>selected.value ? (isAttempt(selected.value) ? summarizeAttempt(selected.value) : selected.value) : null)
const deletionMessage = ref('')
const time = (ms:number) => ms < 60000 ? Math.round(ms/1000)+' s' : (ms/60000).toFixed(1)+' min'
const dateLabel = (date:string) => new Date(date).toLocaleString(undefined,{dateStyle:'short',timeStyle:'short'})
const ragaName = (id:PracticeRaga)=>ragas.find(r=>r.id===id)?.name
const exerciseName = (id:ExerciseId)=>exercises.find(e=>e.id===id)?.name??customList.value.find(c=>c.id===id)?.name
const notesCount = (entry:PracticeLogEntry)=>isAttempt(entry) ? entry.completedNotes+' / '+entry.totalNotes : entry.notes.length+' / '+entry.notes.length
const pct = (n:number|null)=>n===null?'—':n+'%'
function toggleDetails(entry:PracticeLogEntry) { selected.value=selected.value===entry ? null : entry }
watch([raga,exercise],()=>{selected.value=null})
function removeEntry(entry:PracticeLogEntry) {
  if (!window.confirm('Delete this '+exerciseName(entry.exercise)+' practice log? This cannot be undone.')) return
  try {
    log.value=deletePracticeEntry(localStorage,entry)
    selected.value=null
    deletionMessage.value='Practice log deleted.'
  } catch { deletionMessage.value='Could not delete the log. Browser storage may be unavailable.' }
}
// Compare swaras only within one raga; never combine differently named pitches.
const analysisRaga = computed<PracticeRaga>(()=>raga.value==='all' ? (completed.value[0]?.raga ?? entries.value[0]?.raga ?? (props.bansuri?'bilawal':'shankarabharanam')) : raga.value)
const stats = computed(()=>summarizeProgress(completed.value,analysisRaga.value,exercise.value,props.scale))
const x = (i:number)=>stats.value.recent.length===1?362:42+i*640/(stats.value.recent.length-1)
const y = (p:number)=>174-p*1.5
</script>

<template>
  <section class="progress-page">
    <p class="fine scale-history">Showing practice logs for {{ sa.name }} Sa. Change Flute Sa above to see logs for another scale.</p>
    <div class="filters">
      <label>{{ bansuri?'Thaat':'Raga' }}<select v-model="raga"><option value="all">{{ bansuri?'All thaats':'All ragas' }}</option><option v-for="item in instrumentRagas(!!bansuri).filter(r=>r.id!=='all'&&r.id!=='bansuri-all')" :key="item.id" :value="item.id">{{ item.name }}</option></select></label>
      <label>Exercise<select v-model="exercise"><option value="all">All exercises</option><optgroup label="Basic exercises"><option v-for="item in basicExercises" :key="item.id" :value="item.id">{{ item.name }}</option></optgroup><optgroup v-if="customList.length" label="Custom exercises"><option v-for="item in customList" :key="item.id" :value="item.id">{{ item.name }}</option></optgroup><optgroup v-if="!bansuri" label="Sarali Varisai"><option v-for="item in saraliExercises" :key="item.id" :value="item.id">{{ item.name }}</option></optgroup></select></label>
    </div>
    <div class="summary-grid">
      <div><small>Practice attempts</small><strong>{{ entries.length }}</strong></div>
      <div><small>Completed sessions</small><strong>{{ completed.length }}</strong></div>
      <div><small>Total practice time</small><strong>{{ time(totalTime) }}</strong></div>
    </div>
    <div class="section-card history">
      <div class="heading"><h2>Practice history</h2><span>Newest first</span></div>
      <p v-if="deletionMessage" role="status" class="status-message">{{ deletionMessage }}</p>
      <p v-if="!entries.length" class="empty">No practice logged{{ raga!=='all'||exercise!=='all' ? ' for these filters' : ' yet' }}.</p>
      <div v-else class="table-scroll">
        <table class="history-table">
          <thead><tr><th>Exercise / raga</th><th>Date</th><th>Notes</th><th>Time</th><th>Score</th><th>Actions</th></tr></thead>
          <tbody>
            <template v-for="(entry,i) in entries" :key="entry.id??i">
              <tr :class="{ 'selected-row':selected===entry }">
                <td><strong>{{ exerciseName(entry.exercise) }}</strong><small>{{ ragaName(entry.raga) }}</small></td>
                <td>{{ dateLabel(entry.date) }}</td>
                <td><span class="count">{{ notesCount(entry) }}</span><small :class="isAttempt(entry)?'incomplete':'complete'">{{ isAttempt(entry) ? 'Incomplete' : 'Complete' }}</small></td>
                <td class="nowrap">{{ time(entry.durationMs) }}</td>
                <td><strong v-if="!isAttempt(entry)" class="score">{{ entry.score }}%</strong><span v-else class="muted">—</span></td>
                <td><div class="actions"><button class="view" :aria-expanded="selected===entry" @click="toggleDetails(entry)">{{ selected===entry?'Close':'Details' }}</button><button class="delete" :aria-label="'Delete '+exerciseName(entry.exercise)+' log from '+dateLabel(entry.date)" @click="removeEntry(entry)">Delete</button></div></td>
              </tr>
              <tr v-if="selected===entry" class="detail-row"><td colspan="6">
                <div class="detail-heading"><strong>{{ isAttempt(entry) ? 'Feedback on accepted notes' : 'Session results' }}</strong><span>{{ notesCount(entry) }} notes · {{ practiceSettings(entry.exercise,entry.settings).repetitions }} repetitions · {{ practiceSettings(entry.exercise,entry.settings).holdSeconds }} s/unit · {{ difficultyFor(entry.settings?.difficulty).name }} (±{{ difficultyFor(entry.settings?.difficulty).cents }}¢)</span></div>
                <div v-if="selectedMetrics" class="detail-metrics">
                  <div><small>Note accuracy</small><strong>{{ selectedMetrics.accuracy }}%</strong><span>Correct notes</span></div>
                  <div><small>Intonation</small><strong>{{ selectedMetrics.intonation }}%</strong><span>Pitch closeness</span></div>
                  <div><small>Stability</small><strong>{{ selectedMetrics.stability }}%</strong><span>Steadiness</span></div>
                </div>
                <p v-if="!selectedNotes.length" class="fine">{{ isAttempt(entry) && entry.completedNotes ? 'This older attempt did not record note-level feedback.' : 'No accepted notes were recorded.' }}</p>
                <table v-else class="note-table"><thead><tr><th>Note</th><th>Accuracy</th><th>Intonation</th><th>Stability</th><th>Pitch error</th><th>Hold</th></tr></thead><tbody><tr v-for="(n,j) in selectedNotes" :key="j"><td>{{ j+1 }}. {{ selectedPitches[j]?.symbols[0] }} · {{ selectedPitches[j]?.name }}</td><td>{{ n.accuracy }}%</td><td>{{ n.intonation }}%</td><td>{{ n.stability }}%</td><td>{{ n.meanError>0?'+':'' }}{{ n.meanError }}¢</td><td>{{ (n.holdMs/1000).toFixed(1) }} s</td></tr></tbody></table>
                <p v-if="isAttempt(entry)&&selectedNotes.length" class="fine">Feedback is for accepted notes only; no overall score until the exercise is complete.</p>
              </td></tr>
            </template>
          </tbody>
        </table>
      </div>
      <p class="fine" v-if="entries.length">Incomplete attempts count toward practice time. Overall scores are only given for completed exercises.</p>
    </div>
    <details v-if="completed.length" class="section-card analysis">
      <summary>Learning trends &amp; swara performance</summary>
      <div class="analysis-body">
        <p class="fine">Completed sessions in {{ ragaName(analysisRaga) }}{{ raga==='all' ? ' (most recent practiced raga; choose a raga above to change)' : '' }}. {{ exercise==='all' ? 'Choose one exercise and compare similar difficulty, hold durations and repetition counts.' : exerciseName(exercise)+'. Difficulty, hold durations and repetition counts may differ.' }}</p>
        <div v-if="stats.weakest&&stats.recommended" class="recommendation"><strong>Focus on {{ stats.weakest.symbol }} · {{ stats.weakest.pitch }}</strong><p>Lowest recent swara score: {{ stats.weakest.score }}%. Try {{ stats.recommended.name }} in this raga.</p></div>
        <div v-if="stats.recent.length>=2">
          <div class="heading"><h3>Overall score over time</h3><span>Last {{ stats.recent.length }} completed sessions</span></div>
          <svg class="trend-chart" role="img" aria-label="Score trend for completed sessions" viewBox="0 0 708 210">
            <g v-for="v in [0,25,50,75,100]" :key="v"><line x1="42" :y1="y(v)" x2="682" :y2="y(v)" stroke="#dfe6e3"/><text x="33" :y="y(v)+4" text-anchor="end" font-size="11" fill="#647479">{{ v }}</text></g>
            <polyline :points="stats.recent.map((s,i)=>x(i)+','+y(s.score)).join(' ')" stroke="#14685e" stroke-width="2.5" fill="none"/>
            <circle v-for="(s,i) in stats.recent" :key="i" :cx="x(i)" :cy="y(s.score)" r="4" fill="#14685e"><title>{{ dateLabel(s.date) }} · {{ s.score }}%</title></circle>
            <text v-for="(s,i) in stats.recent" :key="i" :x="x(i)" y="196" font-size="10" text-anchor="middle" fill="#647479">{{ i+1 }}</text>
          </svg>
        </div>
        <p v-else class="fine">Complete at least two sessions in this selection to see a score trend.</p>
        <h3>Swara performance</h3>
        <div class="table-scroll"><table><thead><tr><th>Swara</th><th>Score</th><th>Accuracy</th><th>Intonation</th><th>Stability</th><th>Pitch bias</th><th>Sessions</th></tr></thead><tbody><tr v-for="s in stats.swaras.filter(s=>s.count>0)" :key="s.offset"><td>{{ s.symbol }} · {{ s.pitch }}</td><td>{{ pct(s.score) }}</td><td>{{ pct(s.accuracy) }}</td><td>{{ pct(s.intonation) }}</td><td>{{ pct(s.stability) }}</td><td>{{ s.meanError===null?'—':(s.meanError>0?'+':'')+s.meanError+'¢' }}</td><td>{{ s.sessions }}</td></tr></tbody></table></div>
        <p class="fine">Based on the five latest completed sessions containing each swara. Negative pitch bias means flat; positive means sharp.</p>
      </div>
    </details>
    <p class="fine footer-note">Up to 100 practice logs are saved on this browser. Optional camera recordings are stored separately on this device.</p>
  </section>
</template>
<style scoped>
.progress-page{display:grid;gap:14px;margin-bottom:12px}
.filters{display:flex;gap:12px;flex-wrap:wrap}
.filters label{display:grid;gap:5px;font-size:12px;font-weight:650;color:var(--muted);flex:1 1 180px}
.filters select{width:100%;padding:9px;border:1px solid #c9d9d4;border-radius:6px;background:white;color:#243c38}
.summary-grid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:10px}
.summary-grid>div,.section-card{border:1px solid var(--line);border-radius:9px;padding:14px;background:white}
.summary-grid>div{display:grid;gap:6px}
.summary-grid small,.fine,.muted,.heading span,.detail-heading span{color:var(--muted);font-size:12px}
.summary-grid strong{font-size:26px;color:var(--teal)}
.heading,.detail-heading{display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap}
.heading h2{font-size:18px;margin:0 0 10px}.heading h3,h3{font-size:15px;margin:12px 0 8px}
.history-table{min-width:670px}.progress-page table{font-size:13px;width:100%}.progress-page th,.progress-page td{padding:11px 10px;text-align:left;vertical-align:middle}
.history-table td>small{display:block;margin-top:4px;font-size:11px;color:var(--muted)}
.history-table td .complete{color:#14685e}.history-table td .incomplete{color:#946620}
.count,.score{font-weight:650}.score{color:var(--teal)}.nowrap{white-space:nowrap}
.actions{display:flex;gap:6px;flex-wrap:wrap}.actions button{border:1px solid var(--line);background:#fff;border-radius:5px;padding:6px 8px;font-size:12px;cursor:pointer}.actions .view{color:var(--teal);font-weight:650}.actions .delete{color:#a52b23}.actions button:hover{background:#f1f6f3}
.selected-row td,.detail-row td{background:#f4f8f6}.detail-row>td{padding:14px}.detail-heading{margin-bottom:10px}
.detail-metrics{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px;margin:8px 0 12px}
.detail-metrics>div{display:grid;gap:3px;border:1px solid #d6e5df;background:white;border-radius:6px;padding:9px}
.detail-metrics small,.detail-metrics span{font-size:11px;color:var(--muted)}.detail-metrics strong{font-size:20px;color:var(--teal)}
.note-table td,.note-table th{padding:7px;font-size:12px}.note-table td{background:transparent}
.fine{margin:9px 0 0}.status-message{font-size:13px;color:var(--teal)}.empty{padding:25px 4px;text-align:center;color:var(--muted);font-size:14px}
.analysis summary{cursor:pointer;color:var(--teal);font-size:15px;font-weight:650}.analysis-body{margin-top:12px}.recommendation{padding:12px;margin:10px 0;border-radius:6px;background:#f0f7f4}.recommendation p{font-size:13px;margin:4px 0 0}.trend-chart{width:100%;max-height:260px;display:block}.footer-note{margin:0 2px}
@media(max-width:600px){.summary-grid{gap:6px}.summary-grid>div{padding:10px 8px}.summary-grid strong{font-size:19px}.summary-grid small{font-size:11px}.section-card{padding:10px}}
</style>
