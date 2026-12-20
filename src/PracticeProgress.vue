<script setup lang="ts">
import { computed, ref } from 'vue'
import AttemptFeedback from './AttemptFeedback.vue'
import { ragas } from './fingeringChart'
import { basicExercises, exercises, isSarali, readPracticeLog, isAttempt, targets, deletePracticeEntry, type PracticeLogEntry, type PracticeResult, type ExerciseId, type PracticeRaga } from './guidedPractice'
import { saraliExercises } from './sarali'
import { summarizeProgress } from './progress'

const log = ref(readPracticeLog({getItem:key=>localStorage.getItem(key)}))
const history = computed(()=>log.value.filter((entry): entry is PracticeResult => !isAttempt(entry)))
const raga = ref<PracticeRaga>(log.value[0]?.raga ?? 'shankarabharanam')
const exercise = ref<ExerciseId|'all'>('all')
const selectedResult = ref<PracticeResult|null>(null)
const resultNotes = computed(()=>selectedResult.value ? targets(selectedResult.value.raga,selectedResult.value.exercise) : [])
const ragaName = (id:PracticeRaga)=>ragas.find(r=>r.id===id)?.name
function viewResult(item: PracticeResult) { selectedResult.value=item; raga.value=item.raga; exercise.value=item.exercise; window.scrollTo({top:0,behavior:'smooth'}) }
const practiceHref = computed(() => exercise.value !== 'all' && isSarali(exercise.value) ? '#sarali-varisai' : '#guided-practice')
const attempts = computed(() => log.value.filter(isAttempt).filter(a=>a.raga===raga.value && (exercise.value==='all'||a.exercise===exercise.value)))
const stats = computed(()=>summarizeProgress(history.value,raga.value,exercise.value))
const pct = (n:number|null)=>n===null?'—':n+'%'
const time = (ms:number) => ms < 60000 ? Math.round(ms/1000)+' s' : (ms/60000).toFixed(1)+' min'
const metrics = [
  { key:'score', label:'Overall', color:'#14685e' },
  { key:'accuracy', label:'Note accuracy', color:'#5779a9' },
  { key:'intonation', label:'Intonation', color:'#b37b2b' },
  { key:'stability', label:'Stability', color:'#8a659a' },
] as const
const x = (i:number)=>stats.value.recent.length===1?362:42+i*640/(stats.value.recent.length-1)
const y = (p:number)=>174-p*1.5
const dateLabel = (date:string)=>new Date(date).toLocaleDateString(undefined,{month:'short',day:'numeric'})
const exerciseName = (id:ExerciseId)=>exercises.find(e=>e.id===id)?.name
const deletionMessage = ref('')
function removeEntry(entry:PracticeLogEntry) {
  if (!window.confirm('Delete this '+exerciseName(entry.exercise)+' practice log? This cannot be undone.')) return
  try {
    log.value=deletePracticeEntry(localStorage,entry)
    if (selectedResult.value && (entry.id ? selectedResult.value.id===entry.id : JSON.stringify(selectedResult.value)===JSON.stringify(entry))) selectedResult.value=null
    deletionMessage.value='Practice log deleted.'
  } catch { deletionMessage.value='Could not delete the log. Browser storage may be unavailable.' }
}
</script>

<template>
  <section class="progress-page">
    <p v-if="deletionMessage" role="status" class="fine">{{ deletionMessage }}</p>
    <div v-if="history.length" class="section-card latest-result">
      <div class="heading"><h2>Latest saved result</h2><span>{{ new Date(history[0].date).toLocaleString(undefined,{dateStyle:'short',timeStyle:'short'}) }}</span></div>
      <div class="latest-row"><div><strong>{{ exerciseName(history[0].exercise) }} · {{ ragaName(history[0].raga) }}</strong><p>Accuracy {{ history[0].accuracy }}% · Intonation {{ history[0].intonation }}% · Stability {{ history[0].stability }}%</p></div><strong class="latest-score">{{ history[0].score }}/100</strong><button class="practice-link" @click="viewResult(history[0])">View note results</button></div>
    </div>
    <div v-if="selectedResult" class="section-card">
      <div class="heading"><h2>{{ exerciseName(selectedResult.exercise) }} · {{ ragaName(selectedResult.raga) }} · {{ selectedResult.score }}/100</h2><button class="practice-link" @click="selectedResult=null">Close details</button></div>
      <div class="table-scroll"><table><thead><tr><th>Note</th><th>Accuracy</th><th>Intonation</th><th>Stability</th><th>Pitch error</th><th>Hold</th></tr></thead><tbody><tr v-for="(n,i) in selectedResult.notes" :key="i"><td>{{ resultNotes[i]?.symbols[0] }} · {{ resultNotes[i]?.name }}</td><td>{{ n.accuracy }}%</td><td>{{ n.intonation }}%</td><td>{{ n.stability }}%</td><td>{{ n.meanError }}¢</td><td>{{ (n.holdMs/1000).toFixed(1) }} s</td></tr></tbody></table></div>
    </div>
    <div class="filters">
      <label>Raga<select v-model="raga"><option v-for="item in ragas.filter(r=>r.id!=='all')" :key="item.id" :value="item.id">{{ item.name }}</option></select></label>
      <label>Exercise<select v-model="exercise"><option value="all">All exercises</option><optgroup label="Basic exercises"><option v-for="item in basicExercises" :key="item.id" :value="item.id">{{ item.name }}</option></optgroup><optgroup label="Sarali Varisai"><option v-for="item in saraliExercises" :key="item.id" :value="item.id">{{ item.name }}</option></optgroup></select></label>
      <a class="practice-link" :href="practiceHref">Start practice →</a>
    </div>
    <div class="summary-grid">
      <div><small>All attempts (selected)</small><strong>{{ stats.sessions.length + attempts.length }}</strong></div>
      <div><small>Completed sessions</small><strong>{{ stats.sessions.length }}</strong></div>
      <div><small>Practice time</small><strong>{{ time(stats.durationMs + attempts.reduce((sum,a)=>sum+a.durationMs,0)) }}</strong></div>
      <div><small>Best score</small><strong>{{ pct(stats.best) }}</strong></div>
      <div><small>Swara coverage</small><strong>{{ stats.practiced }} / {{ stats.swaras.length }}</strong></div>
    </div>
    <div v-if="attempts.length" class="section-card">
      <div class="heading"><h2>Incomplete attempts</h2><span>{{ attempts.length }} recorded</span></div>
      <div class="table-scroll"><table><thead><tr><th>Date</th><th>Exercise</th><th>Notes completed</th><th>Time</th><th>Note feedback</th><th>Actions</th></tr></thead><tbody><tr v-for="a in attempts" :key="a.id"><td>{{ new Date(a.date).toLocaleString(undefined,{dateStyle:'short',timeStyle:'short'}) }}</td><td>{{ exerciseName(a.exercise) }}</td><td>{{ a.completedNotes }} / {{ a.totalNotes }}</td><td>{{ time(a.durationMs) }}</td><td><AttemptFeedback :attempt="a" /></td><td><button class="delete-link" @click="removeEntry(a)">Delete</button></td></tr></tbody></table></div>
      <p class="fine">Feedback describes only successfully held notes; incomplete attempts count toward practice time but do not affect completed-session scores.</p>
    </div>
    <div v-if="!stats.sessions.length" class="section-card empty">
      <h2>No completed sessions for this selection yet</h2>
      <p>Complete an exercise on the practice page. Your real scores will appear here automatically.</p>
      <a :href="practiceHref">Go to practice →</a>
    </div>
    <template v-else>
      <div class="section-card recommendation">
        <h2>What to practice next</h2>
        <template v-if="stats.weakest && stats.recommended">
          <p><strong>{{ stats.weakest.symbol }} · {{ stats.weakest.pitch }}</strong> has the lowest recent score ({{ stats.weakest.score }}%) among swaras with at least two completed sessions.</p>
          <p>Try <strong>{{ stats.recommended.name }}</strong> in the selected raga. <span v-if="stats.weakest.meanError !== null && Math.abs(stats.weakest.meanError) >= 5">Your successful holds tend to be {{ stats.weakest.meanError < 0 ? 'flat' : 'sharp' }} by {{ Math.abs(stats.weakest.meanError) }} cents.</span></p>
        </template>
        <p v-else>Repeat the same exercise at least twice so we can identify a swara that needs extra practice.</p>
        <a :href="practiceHref">Go to practice →</a>
      </div>
      <div class="section-card">
        <div class="heading"><h2>Performance over time</h2><span>Last {{ stats.recent.length }} completed sessions</span></div>
        <p v-if="stats.change!==null" class="trend">{{ stats.change > 0 ? '+' : '' }}{{ stats.change }} points · recent session block vs preceding block<span v-if="exercise==='all'"> (may include different exercises)</span></p>
        <div class="chart-legend"><span v-for="m in metrics" :key="m.key"><i :style="{background:m.color}"></i>{{ m.label }}</span></div>
        <svg class="trend-chart" role="img" aria-label="Session score trend for overall score, note accuracy, intonation and stability" viewBox="0 0 708 210">
          <g v-for="v in [0,25,50,75,100]" :key="v"><line x1="42" :y1="y(v)" x2="682" :y2="y(v)" stroke="#dfe6e3"/><text x="33" :y="y(v)+4" text-anchor="end" font-size="11" fill="#647479">{{ v }}</text></g>
          <g v-for="m in metrics" :key="m.key">
            <polyline v-if="stats.recent.length>1" :points="stats.recent.map((s,i)=>x(i)+','+y(s[m.key])).join(' ')" :stroke="m.color" stroke-width="2.2" stroke-linejoin="round" fill="none"/>
            <circle v-for="(s,i) in stats.recent" :key="i" :cx="x(i)" :cy="y(s[m.key])" r="3.5" :fill="m.color"><title>{{ m.label }}: {{ s[m.key] }}% · {{ dateLabel(s.date) }}</title></circle>
          </g>
          <text v-for="(s,i) in stats.recent" :key="i" :x="x(i)" y="196" font-size="10" text-anchor="middle" fill="#647479">{{ i+1 }}</text>
        </svg>
        <p class="fine">Sessions shown in chronological order. Select one exercise to compare like for like.</p>
      </div>
    </template>
    <div class="section-card">
      <div class="heading"><h2>Swara performance</h2><span>Latest 5 sessions containing each swara</span></div>
      <div class="table-scroll"><table class="swara-table">
        <thead><tr><th>Swara</th><th>Score</th><th>Note accuracy</th><th>Intonation</th><th>Stability</th><th>Pitch bias</th><th>Time to hold</th><th>Notes / sessions</th></tr></thead>
        <tbody><tr v-for="s in stats.swaras" :key="s.offset">
          <td><strong>{{ s.symbol }}</strong><small>{{ s.pitch }}</small></td>
          <td><template v-if="s.score!==null"><div class="score-label">{{ s.score }}% <small v-if="s.sessions<2">Early</small></div><div class="bar"><i :style="{width:s.score+'%',background:s.score>=80?'#21876d':s.score>=60?'#b37b2b':'#b26051'}"></i></div></template><span v-else class="unpracticed">Not practiced</span></td>
          <td>{{ pct(s.accuracy) }}</td><td>{{ pct(s.intonation) }}</td><td>{{ pct(s.stability) }}</td>
          <td>{{ s.meanError===null?'—':(s.meanError>0?'+':'')+s.meanError+'¢' }}</td><td>{{ s.acquisitionMs===null?'—':(s.acquisitionMs/1000).toFixed(1)+' s' }}</td><td>{{ s.count }} / {{ s.sessions }}</td>
        </tr></tbody>
      </table></div>
      <p class="fine">Negative pitch bias = flat, positive = sharp. Time to hold is the wait until a successful steady hold starts, not a rhythm score. A swara with one completed session is marked Early.</p>
    </div>
    <div v-if="stats.sessions.length" class="section-card">
      <h2>Session history</h2>
      <div class="table-scroll"><table><thead><tr><th>Date</th><th>Exercise</th><th>Score</th><th>Accuracy</th><th>Intonation</th><th>Stability</th><th>Details</th><th>Actions</th></tr></thead><tbody><tr v-for="(s,i) in [...stats.sessions].reverse()" :key="i"><td>{{ new Date(s.date).toLocaleString(undefined,{dateStyle:'short',timeStyle:'short'}) }}</td><td>{{ exerciseName(s.exercise) }}</td><td>{{ s.score }}%</td><td>{{ s.accuracy }}%</td><td>{{ s.intonation }}%</td><td>{{ s.stability }}%</td><td><button class="practice-link" @click="viewResult(s)">View</button></td><td><button class="delete-link" @click="removeEntry(s)">Delete</button></td></tr></tbody></table></div>
    </div>
    <p class="fine">Up to 100 practice attempts are saved in this browser. Scores use completed sessions only and measure straight-note pitch performance, not tone quality, gamakas, or rhythm.</p>
  </section>
</template>
<style scoped>
.delete-link{background:none;color:#a52b23;border:1px solid #e5c1bd;border-radius:5px;padding:6px 9px;cursor:pointer;font-size:12px}.latest-row{display:flex;align-items:center;gap:14px;flex-wrap:wrap}.latest-row>div{flex:1}.latest-row p{margin-top:5px!important}.latest-score{font-size:24px;color:var(--teal)}button.practice-link{border:0;cursor:pointer}.progress-page{display:grid;gap:12px;margin-bottom:12px}.filters,.section-card,.summary-grid>div{border:1px solid var(--line);border-radius:9px;padding:14px;background:white}.filters{display:flex;align-items:end;gap:12px;flex-wrap:wrap;background:#f8faf9}.filters label{display:grid;gap:5px;font-size:12px;font-weight:650;color:var(--muted);flex:1 1 160px}.filters select{width:100%;padding:8px;border:1px solid #c9d9d4;border-radius:6px;background:white;color:#243c38}.practice-link{background:var(--teal);color:white;padding:9px 13px;border-radius:6px;text-decoration:none;font-size:13px;font-weight:650}.summary-grid{display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:8px}.summary-grid>div{display:grid;gap:5px}.summary-grid small,.swara-table small{font-size:11px;color:var(--muted)}.summary-grid strong{font-size:25px;color:var(--teal)}.section-card h2{font-size:18px;margin:0 0 10px}.heading{display:flex;justify-content:space-between;gap:8px;align-items:baseline;flex-wrap:wrap}.heading span{font-size:12px;color:var(--muted)}.section-card p{font-size:13px;margin:0 0 8px}.recommendation{background:#f0f7f4;border-color:#c6ded5}.section-card a{font-size:13px;font-weight:650}.trend{color:var(--teal);font-weight:600}.chart-legend{display:flex;gap:12px;flex-wrap:wrap;font-size:12px;color:var(--muted);margin:8px 0}.chart-legend span{display:flex;gap:5px;align-items:center}.chart-legend i{width:9px;height:9px;border-radius:50%}.trend-chart{display:block;width:100%;max-height:260px}.section-card .fine,.progress-page>.fine{font-size:11px;color:var(--muted);margin:8px 0 0}.swara-table{min-width:750px}.progress-page table{font-size:12px}.progress-page td,.progress-page th{padding:8px 10px}.swara-table td:first-child strong{display:block;color:var(--teal);font-size:16px}.swara-table td:first-child small{display:block}.score-label{display:flex;gap:5px;align-items:baseline;justify-content:space-between;font-weight:650}.bar{height:6px;border-radius:4px;background:#e7eeeb;margin-top:4px;overflow:hidden;min-width:70px}.bar i{height:100%;display:block;border-radius:4px}.unpracticed{color:var(--muted);white-space:nowrap;font-size:11px}@media(max-width:600px){.summary-grid{grid-template-columns:1fr 1fr}.summary-grid strong{font-size:22px}}
</style>
