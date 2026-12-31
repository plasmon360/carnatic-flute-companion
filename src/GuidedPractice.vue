<script setup lang="ts">
import { computed, inject, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { scalePitch, sameScale, type FluteScale } from './fluteScale'
import AttemptFeedback from './AttemptFeedback.vue'
import SwaraLadder from './SwaraLadder.vue'
import PracticeCamera from './PracticeCamera.vue'
import ToneButton from './ToneButton.vue'
import { toneKey } from './tonePlayer'
import { describeFingering, ragas, instrumentRagas, isBansuriRaga, matchFingeringPitch, fingeringCards } from './fingeringChart'
import { saraliExercises } from './sarali'
import { basicExercises, alankarExercises, beginnerAlankarExercises, isBeginnerAlankar, isAlankar, exercises, practiceCards, targets, entryTargets, steadyNoteName, practiceSettings, holdSecondOptions, PracticeSession, difficulties, difficultyFor, defaultDifficulty, type Difficulty, readPracticeLog, savePracticeEntry, upsertPracticeEntry, isAttempt, type PracticeAttempt, type PracticeLogEntry, type ExerciseId, type PracticeRaga, type PracticeResult } from './guidedPractice'
import CustomExerciseBuilder from './CustomExerciseBuilder.vue'
import { readCustomExercises, saveCustomExercise, type CustomExercise } from './customExercises'
import { useMicrophonePitch } from './useMicrophonePitch'
import RhythmPractice from './RhythmPractice.vue'
import OrnamentPractice from './OrnamentPractice.vue'
import PracticeAudioLibrary from './PracticeAudioLibrary.vue'
import { recordSessionAudio } from './longNoteSessions'
import { saveAudioSession, type AudioSession } from './audioSessions'

const emit = defineEmits<{ change: [] }>()
const props = defineProps<{ course?: 'sarali'; scale:FluteScale; bansuri?:boolean }>()
const sarali = props.course === 'sarali'
const gameMode = ref(false)
const practiceMode=ref<'hold'|'rhythm'|'ornament'>('hold'),rhythmActive=ref(false)
const cameraTools=ref<InstanceType<typeof PracticeCamera>|null>(null)
const recordReady=ref(false)
const choices = sarali ? saraliExercises : basicExercises
const exerciseGroups=[{label:'Middle-register notes',items:basicExercises.filter(e=>e.degrees.length===1&&e.degrees[0]>=0&&e.degrees[0]<7)},{label:'Lower-register notes',items:basicExercises.filter(e=>e.degrees.length===1&&e.degrees[0]<0)},{label:'Upper-register notes',items:basicExercises.filter(e=>e.degrees.length===1&&e.degrees[0]>=7)},{label:'Note sequences & octave transitions',items:basicExercises.filter(e=>e.degrees.length>1&&!isAlankar(e.id))},{label:'Beginner alankars · Flute Sangam (20)',items:beginnerAlankarExercises},{label:'Earlier alankars (7)',items:alankarExercises}]
const customExercises=ref(readCustomExercises(localStorage))
const customNotice=ref('')
const log = ref<PracticeLogEntry[]>(readPracticeLog({ getItem: key => localStorage.getItem(key) }))
const sa=computed(()=>scalePitch(props.scale))
const scaleLog=computed(()=>log.value.filter(entry=>sameScale(entry.scale,props.scale) && isBansuriRaga(entry.raga)===!!props.bansuri))
const lastPractice = scaleLog.value.find(entry => (choices.some(c=>c.id===entry.exercise)||(!sarali&&customExercises.value.some(c=>c.id===entry.exercise))))
const raga = ref<PracticeRaga>(lastPractice?.raga ?? (props.bansuri?'bilawal':sarali ? 'harikambhoji' : 'shankarabharanam'))
const exercise = ref<ExerciseId>(sarali ? (lastPractice?.exercise ?? 'sarali-1') : 'sa')
const currentCustom=computed(()=>customExercises.value.find(c=>c.id===exercise.value))
function addCustom(item:CustomExercise){
  if(active.value||previewing.value||rhythmActive.value)return
  try{customExercises.value=saveCustomExercise(localStorage,item);exercise.value=item.id;customNotice.value='Saved '+item.name+'.'}
  catch{customNotice.value='Could not save the exercise. Check browser storage.'}
}
const lessonIndex = computed(() => choices.findIndex(e => e.id === exercise.value))
function moveLesson(delta: number) { const next = choices[lessonIndex.value + delta]; if (next) exercise.value = next.id }
const initialSettings=practiceSettings(exercise.value,scaleLog.value.find(entry=>entry.raga===raga.value&&entry.exercise===exercise.value)?.settings)
const repetitions=ref(initialSettings.repetitions)
const holdSeconds=ref(initialSettings.holdSeconds)
const difficulty=ref<Difficulty>(defaultDifficulty)
const tolerance=computed(()=>difficultyFor(difficulty.value).cents)
const meterRange=computed(()=>Math.max(50,tolerance.value*1.25))
const meterBand=computed(()=>50*tolerance.value/meterRange.value)
const meterPosition=computed(()=>50+50*Math.max(-meterRange.value,Math.min(meterRange.value,cents.value??0))/meterRange.value)
const ladderRungs = computed(()=>{const cards=practiceCards(raga.value,props.scale),degrees=sequence.value.map(n=>n.degree);const lo=Math.min(0,...degrees),hi=Math.max(7,...degrees);return cards.filter(c=>c.degree>=lo&&c.degree<=hi)})
const sequence = computed(() => targets(raga.value, exercise.value,repetitions.value,props.scale,currentCustom.value))
const rhythmNotes=computed(()=>targets(raga.value,exercise.value,1,props.scale,currentCustom.value).map(n=>({frequency:n.frequency,label:n.symbols[0]+' · '+n.name,units:n.units})))
function startRhythm(){tone.stop();emit('change')}
watch(practiceMode,()=>{reset();tone.stop()})
const notesPerRep=computed(()=>targets(raga.value,exercise.value,1,props.scale,currentCustom.value).length)
const steadyNote = computed(() => {const name=steadyNoteName(exercise.value);return props.bansuri?name?.replace('Ri','Re')??null:name})
const tone = inject(toneKey)!
const previewButton = Symbol('exercise-preview')
const previewing = computed(() => tone.playing.value === previewButton)
const previewIndex = computed(() => previewing.value ? tone.sequenceIndex.value : null)
const index = ref(0)
const completedReps=computed(()=>Math.floor(index.value/notesPerRep.value))
const currentRep=computed(()=>Math.min(repetitions.value,Math.floor((previewIndex.value??index.value)/notesPerRep.value)+1))
const visibleStart=computed(()=>steadyNote.value?0:(currentRep.value-1)*notesPerRep.value)
const visibleSequence=computed(()=>steadyNote.value?sequence.value:sequence.value.slice(visibleStart.value,visibleStart.value+notesPerRep.value))
const progress = ref(0)
const release = ref(false)
const latest = ref<number | null>(null)
const result = ref<PracticeResult | null>(null)
const history = computed(() => scaleLog.value.filter((entry): entry is PracticeResult => !isAttempt(entry)))
const attempts = computed(() => scaleLog.value.filter(isAttempt))
const savedNotice = ref('')
let attempt: PracticeAttempt | null = null
let lastSavedAt = -Infinity
function saveEntry(entry: PracticeLogEntry) {
  try { log.value = savePracticeEntry(localStorage,entry); saveError.value = false; return true }
  catch { log.value = upsertPracticeEntry(log.value,entry); saveError.value = true; return false }
}
function checkpoint(now: number) {
  if (!session || !attempt) return
  attempt = {...attempt, completedNotes:session.index, notes:[...session.results], durationMs: Math.max(0,now-session.started)}
  saveEntry(attempt)
  lastSavedAt = now
}
function finishAttempt() {
  if (!session || !attempt) return
  checkpoint(performance.now())
  savedNotice.value = saveError.value ? 'Attempt could not be saved.' : 'Incomplete attempt saved · '+session.index+' of '+attempt.totalNotes+' notes.'
  session = null
  attempt = null
}

const saveError = ref(false)
let session: PracticeSession | null = null
const saveAudio=ref(true),recordingAudio=ref(false),savingAudio=ref(false),audioRevision=ref(0),audioNotice=ref('')
const audioScope=computed(()=>['guided',props.bansuri?'bansuri':'carnatic',sa.value.frequency.toFixed(2),raga.value,exercise.value].join(':'))
let audioRecorder:ReturnType<typeof recordSessionAudio>|null=null
let audioDraft:Omit<AudioSession,'audio'|'duration'>|null=null, audioStarted=0
function startAudio(stream:MediaStream){
  if(!saveAudio.value)return
  try{
    audioRecorder=recordSessionAudio(stream);audioStarted=performance.now();recordingAudio.value=true
    audioDraft={id:crypto.randomUUID(),key:audioScope.value,title:(exerciseName(exercise.value)??exercise.value)+' · '+sa.value.name,date:Date.now(),targets:[],tolerance:tolerance.value}
    captureTarget(audioStarted,0)
  }catch{audioNotice.value='Audio recording unavailable; note feedback still works.'}
}
function captureTarget(now:number,i:number){
  if(!audioDraft)return
  const note=sequence.value[Math.min(i,sequence.value.length-1)]
  if(!note)return
  const last=audioDraft.targets.at(-1)
  if(!last||last.frequency!==note.frequency)audioDraft.targets.push({at:Math.max(0,(now-audioStarted)/1000),frequency:note.frequency,label:note.symbols[0]+' · '+note.name})
}
async function finishAudio(){
  const recorder=audioRecorder,draft=audioDraft
  audioRecorder=null;audioDraft=null;recordingAudio.value=false
  if(!recorder||!draft)return
  savingAudio.value=true
  const duration=Math.max(0,(performance.now()-audioStarted)/1000)
  try{
    const audio=await recorder.stop()
    if(!audio)throw Error('empty audio')
    await saveAudioSession({...draft,audio,duration})
    audioRevision.value++;audioNotice.value='Audio recording saved.'
  }catch{audioNotice.value='Could not save audio; practice feedback is saved separately.'}
  finally{savingAudio.value=false}
}

function onSample(frequency: number | null, now: number) {
  if (state.value !== 'listening') return
  latest.value = frequency
  if (!session) {
    session = new PracticeSession(sequence.value.map(n => n.frequency), now, sequence.value.map(n => n.units*holdSeconds.value), tolerance.value)
    attempt = {custom:currentCustom.value?{...currentCustom.value,degrees:[...currentCustom.value.degrees]}:undefined,scale:{...props.scale},id:crypto.randomUUID(),status:'incomplete',date:new Date().toISOString(),raga:raga.value,exercise:exercise.value,completedNotes:0,totalNotes:sequence.value.length,durationMs:0,settings:{repetitions:repetitions.value,holdSeconds:holdSeconds.value,difficulty:difficulty.value}}
    checkpoint(now)
  }
  captureTarget(now,session.index)
  const previousIndex = session.index
  session.sample(frequency, now)
  index.value = session.index
  progress.value = session.progress
  release.value = session.needsRelease
  if (session.done) {
    result.value = {...session.result(raga.value, exercise.value, now, attempt?.date),id:attempt?.id,settings:attempt?.settings,scale:attempt?.scale,custom:attempt?.custom}
    savedNotice.value = saveEntry(result.value) ? 'Completed session saved.' : 'Session could not be saved.'
    attempt = null
    cameraTools.value?.stopRecording()
    void finishAudio()
    stop()
    session = null
  } else if (previousIndex !== session.index || now-lastSavedAt >= 5000) checkpoint(now)
}
const { state, message, start, stop } = useMicrophonePitch(() => emit('change'), false, onSample, stream=>{cameraTools.value?.startRecording(stream);startAudio(stream)})
const active = computed(() => state.value === 'listening' || state.value === 'requesting')
const target = computed(() => sequence.value[Math.min(previewIndex.value ?? index.value, sequence.value.length-1)])
const reading = computed(() => matchFingeringPitch(latest.value, raga.value, true,props.scale))
const cents = computed(() => latest.value === null ? null : 1200 * Math.log2(latest.value / target.value.frequency))
const inTune = computed(() => cents.value !== null && Math.abs(cents.value) <= tolerance.value)
const feedback = computed(() => {
  if (state.value === 'error') return message.value
  if (state.value === 'requesting') return 'Waiting for microphone permission…'
  if (previewing.value) return 'Listen to the exercise. Then try it on your flute.'
  if (result.value) return 'Exercise complete!'
  if (!active.value) return 'Listen to the notes, then start when ready.'
  if (release.value) return steadyNote.value ? 'Repetition '+index.value+' complete. Stop blowing briefly, then play '+steadyNote.value+' for repetition '+(index.value+1)+'.' : 'Stop blowing briefly, then play the same note again.'
  if (cents.value === null) return steadyNote.value ? 'Play '+steadyNote.value+' for repetition '+(index.value+1)+'.' : 'Play the highlighted note.'
  if (Math.abs(cents.value) >= 50) return 'Different note — check your fingering.'
  if (!inTune.value) return cents.value < 0 ? 'A little flat — gently adjust the air stream.' : 'A little sharp — gently adjust the air stream.'
  return 'Correct note — keep holding it.'
})
function reset() {
  void finishAudio()
  cameraTools.value?.stopRecording()
  finishAttempt()
  stop()
  session = null
  index.value = 0; progress.value = 0; release.value = false; latest.value = null; result.value = null
}
function begin() { tone.stop(); reset(); savedNotice.value = ''; audioNotice.value=''; void start() }
watch(state, value => { if (value === 'error' || value === 'idle') {cameraTools.value?.stopRecording();void finishAudio();finishAttempt()} }, { flush: 'sync' })
const bpm = ref(60)
const speed = ref(1)
const clock = ref(performance.now())
const previewStart = ref(clock.value)
const guideStart = ref<number | null>(null)
let timer: ReturnType<typeof setInterval> | undefined
onMounted(() => { window.addEventListener('pagehide', reset); if (sarali) timer = setInterval(() => { clock.value = performance.now() }, 40) })
watch(previewIndex, () => { previewStart.value = performance.now() })
const beat = computed(() => {
  if (previewing.value && previewIndex.value !== null) {
    const n = sequence.value[previewIndex.value]
    if (!n) return null
    const elapsedUnits = Math.max(0,clock.value-previewStart.value) * bpm.value * speed.value / 60000
    return Math.floor((n.startUnit + Math.min(n.units-.001,elapsedUnits))/speed.value)%8
  }
  return guideStart.value === null ? null : Math.floor(Math.max(0,clock.value-guideStart.value)*bpm.value/60000)%8
})
function toggleGuide() { guideStart.value = guideStart.value === null ? performance.now() : null }
function playDemo() {
  guideStart.value = null
  tone.playSequence(sequence.value,previewButton,sarali ? sequence.value.map(n=>n.units*60/(bpm.value*speed.value)) : sequence.value.map(n=>n.units*holdSeconds.value))
}
onBeforeUnmount(() => { void finishAudio();cameraTools.value?.stopRecording();finishAttempt(); window.removeEventListener('pagehide', reset); if (previewing.value) tone.stop(); if (timer) clearInterval(timer) })
watch([raga,exercise], () => {
  reset(); guideStart.value = null; emit('change')
  const last=scaleLog.value.find(e=>e.raga===raga.value&&e.exercise===exercise.value)
  const settings=practiceSettings(exercise.value,last?.settings)
  repetitions.value=settings.repetitions;holdSeconds.value=settings.holdSeconds
})
watch([repetitions,holdSeconds,difficulty],()=>{ reset(); tone.stop() })
watch([bpm,speed], () => { guideStart.value = null; if (previewing.value) tone.stop() })
const completedLessons = computed(() => new Set(history.value.filter(h => h.raga === raga.value && choices.some(c => c.id === h.exercise)).map(h=>h.exercise)).size)
const lessonAttempts = computed(() => attempts.value.filter(h => h.raga === raga.value && h.exercise === exercise.value))
const lessonHistory = computed(() => history.value.filter(h => h.raga === raga.value && h.exercise === exercise.value))
const ragaName = (id: PracticeRaga) => ragas.find(r => r.id === id)?.name
const exerciseName = (id: ExerciseId) => exercises.find(e => e.id === id)?.name??customExercises.value.find(c=>c.id===id)?.name??log.value.find(e=>e.exercise===id)?.custom?.name
const resultSequence=computed(()=>result.value?entryTargets(result.value):[])
async function showResult(item: PracticeResult) {
  tone.stop()
  const settings=practiceSettings(item.exercise,item.settings)
  repetitions.value=settings.repetitions; holdSeconds.value=settings.holdSeconds; difficulty.value=settings.difficulty
  await nextTick()
  result.value=item; index.value=sequence.value.length; savedNotice.value='Viewing a previously saved result.'
}
const seconds = (ms: number) => (ms/1000).toFixed(1) + ' s'
</script>
<template>
  <section class="guided">
    <div class="setup">
      <label>{{ bansuri?'Thaat':'Raga' }}<select v-model="raga" :disabled="active||rhythmActive||savingAudio"><option v-for="item in instrumentRagas(!!bansuri).filter(r => r.id !== 'all' && r.id !== 'bansuri-all')" :key="item.id" :value="item.id">{{ item.name }}</option></select></label>
      <label v-if="practiceMode!=='ornament'">Exercise<select v-model="exercise" :disabled="active||rhythmActive||savingAudio"><template v-if="sarali"><option v-for="item in saraliExercises" :key="item.id" :value="item.id">{{ item.name }}{{ history.some(h=>h.raga===raga && h.exercise===item.id) ? ' ✓' : '' }}</option></template><optgroup v-for="group in sarali?[]:exerciseGroups" :key="group.label" :label="group.label"><option v-for="item in group.items" :key="item.id" :value="item.id">{{ bansuri?item.name.replace('Ri','Re'):item.name }}{{ history.some(h=>h.raga===raga && h.exercise===item.id) ? ' ✓' : '' }}</option></optgroup><optgroup v-if="!sarali&&customExercises.length" label="My custom exercises"><option v-for="item in customExercises" :key="item.id" :value="item.id">{{ item.name }}{{ history.some(h=>h.raga===raga && h.exercise===item.id) ? ' ✓' : '' }}</option></optgroup></select></label>
      <label v-if="!sarali">Practice mode<select v-model="practiceMode" :disabled="active||previewing||rhythmActive||savingAudio"><option value="hold">Hold · at your own pace</option><option value="rhythm">Rhythm · play on the beat</option><option value="ornament">Ornamentation · Meend &amp; Gamak</option></select></label>
      <label v-if="!sarali&&practiceMode==='hold'">Practice view<select v-model="gameMode" :disabled="active || previewing"><option :value="false">Standard</option><option :value="true">Kuromi’s Swara Ladder</option></select></label>
      <div class="setup-tonic"><small>My flute</small><strong>{{ sa.name }} Sa · {{ sa.frequency.toFixed(2) }} Hz</strong></div>
    </div>
    <p v-if="!sarali&&practiceMode!=='ornament'&&isBeginnerAlankar(exercise)" class="fine"><a href="https://flutesangam.com/learn/alankaras/beginner" target="_blank" rel="noopener noreferrer">Reference: Flute Sangam beginner alankars</a> · Ascending and descending drills. Exercises 9 and 11 share the same pattern in the reference.</p>
    <CustomExerciseBuilder v-if="!sarali&&practiceMode!=='ornament'" :cards="practiceCards(raga,scale)" :disabled="active||previewing||rhythmActive||savingAudio" @save="addCustom" />
    <p v-if="customNotice" class="fine" role="status">{{ customNotice }}</p>
    <div v-if="sarali" class="exercise-panel tala-panel">
      <div class="section-top"><button class="action secondary" :disabled="active || lessonIndex===0" @click="moveLesson(-1)">← Previous</button><strong>Lesson {{ lessonIndex+1 }} of 14 · {{ completedLessons }} practiced</strong><button class="action secondary" :disabled="active || lessonIndex===13" @click="moveLesson(1)">Next →</button></div>
      <p class="fine">Start with Harikambhoji to learn the basic finger positions, then try the same lesson in the other ragas. Learn the notes at your own pace before adding rhythm.</p>
      <details><summary>Tempo &amp; Adi Tala guide (optional)</summary>
        <div class="setup"><label>Tempo (beats/min)<select v-model.number="bpm" :disabled="previewing"><option v-for="b in [40,50,60,70,80,100,120]" :key="b" :value="b">{{ b }} BPM</option></select></label><label>Speed<select v-model.number="speed" :disabled="previewing"><option :value="1">First · 1 unit per beat</option><option :value="2">Second · 2 units per beat</option><option :value="4">Third · 4 units per beat</option></select></label><button class="action secondary" :disabled="previewing" @click="toggleGuide">{{ guideStart===null ? 'Start silent beat guide' : 'Stop beat guide' }}</button></div>
        <div class="beats"><div v-for="(gesture,i) in ['Clap','Little','Ring','Middle','Clap','Wave','Clap','Wave']" :key="i" :class="{ 'beat-active':beat===i, 'beat-group':i===4||i===6 }"><strong>{{ i+1 }}</strong><small>{{ gesture }}</small></div></div>
        <p class="fine">Adi Tala counts 8 beats (4 + 2 + 2). The guide follows the demo or runs independently during practice. Speed changes the demo, not scoring. At higher speeds a line takes fewer beats.</p>
      </details>
      <p class="fine"><a href="https://breathemusicacademy.com/wp-content/uploads/2025/03/Level1to4-VarisaisAlankarams.pdf#page=6" target="_blank" rel="noopener">Traditional exercise reference</a> · Teaching traditions may vary.</p>
    </div>
    <template v-if="practiceMode==='hold'">
    <div class="exercise-panel">
      <div class="setup practice-options">
        <label>Difficulty<select v-model="difficulty" :disabled="active || previewing"><option v-for="d in difficulties" :key="d.id" :value="d.id">{{ d.name }} · ±{{ d.cents }}¢</option></select></label>
        <label>{{ sarali ? 'Hold time per unit' : 'Hold each note' }}<select v-model.number="holdSeconds" :disabled="active || previewing"><option v-for="s in holdSecondOptions" :key="s" :value="s">{{ s }} {{ s===1?'second':'seconds' }}</option></select></label>
        <label>{{ steadyNote ? steadyNote+' repetitions' : 'Repeat full sequence' }}<select v-model.number="repetitions" :disabled="active || previewing"><option v-for="n in (sarali?[1,2,3,4,5]:[1,2,3,4,5,6,7,8,9,10])" :key="n" :value="n">{{ n }} {{ n===1?'time':'times' }}</option></select></label>
        <div class="setup-tonic"><small>Minimum playing time</small><strong>{{ sequence.reduce((sum,n)=>sum+n.units,0)*holdSeconds }} s</strong></div>
      </div>
      <div class="section-top"><h2>Play the sequence</h2><div class="sequence-actions"><span aria-live="polite">{{ previewing ? 'Listening · ' + ((previewIndex ?? 0) + 1) : index }} of {{ sequence.length }} notes</span><button type="button" class="action secondary" :disabled="active" @click="playDemo">{{ previewing ? '■ Stop exercise' : '▶ Listen to exercise' }}</button></div></div>
      <div class="repetition-guide" :class="{ 'release-prompt':release && active }">
        <div class="section-top"><strong>{{ index === sequence.length && !previewing ? 'All '+repetitions+' repetitions complete' : 'Repetition '+currentRep+' of '+repetitions }}</strong><span>{{ completedReps }} / {{ repetitions }} completed</span></div>
        <progress :value="completedReps" :max="repetitions" aria-label="Repetitions completed"></progress>
        <p>{{ release && active ? 'Stop blowing briefly, then play the same note again.' : steadyNote ? 'Play '+steadyNote+' '+repetitions+' separate times. Hold for '+holdSeconds+' s each, then stop blowing briefly between repetitions.' : 'Play the full sequence '+repetitions+' time(s). The next repetition begins automatically.' }}</p>
      </div>
      <div class="sequence" :class="{ 'sarali-sequence': sarali, 'long-sequence': !sarali && visibleSequence.length > 8 }" :style="{ '--count': visibleSequence.length }">
        <div v-for="(note,i) in visibleSequence" :key="i" class="step" :style="sarali ? { gridColumn: 'span ' + note.units } : undefined" :class="{ current: !previewing && i + visibleStart === index, complete: !previewing && i + visibleStart < index, preview: previewIndex === i + visibleStart }" :aria-current="i + visibleStart === (previewIndex ?? index) ? 'step' : undefined">
          <small v-if="steadyNote">Rep {{ i+1 }}</small><strong>{{ note.symbols[0] }}</strong><span>{{ note.name }}<template v-if="note.units>1"> · ×{{ note.units }}</template></span><span v-if="i + visibleStart < index" class="check" aria-label="Completed">✓</span><ToneButton v-else-if="!sarali" :pitch="note" compact :disabled="active || previewing" />
        </div>
      </div>
      <div :class="{'game-layout':gameMode && !sarali}">
      <SwaraLadder v-if="gameMode && !sarali" :rungs="ladderRungs" :sequence="sequence" :accepted="index" :preview-index="previewIndex" :active="active" :release="release" :progress="progress" />
      <div v-if="!result" class="live-grid">
        <div class="target">
          <div class="section-top"><small>{{ previewing ? 'Listening to' : 'Target note' }}</small><ToneButton :pitch="target" :disabled="active || previewing" listen-label="Listen to note" /></div>
          <div class="note-big">{{ target.symbols[0] }} <span>{{ target.name }}</span></div>
          <small>{{ target.frequency.toFixed(2) }} Hz · {{ target.register }} register · {{ target.register==='Lower'?'Gentle, focused air':target.air === 'Normal' ? 'Normal air' : 'Faster, focused air' }}</small>
          <div class="hole-labels" :style="{gridTemplateColumns: 'repeat('+(target.holes.length+1)+',minmax(0,1fr))'}"><span>Blow</span><span v-for="n in target.holes.length" :key="n">{{ n }}</span></div>
          <div class="flute-track" :style="{gridTemplateColumns: 'repeat('+(target.holes.length+1)+',minmax(0,1fr))'}" role="img" :aria-label="describeFingering(target.holes)"><span class="mouth"></span><span v-for="(hole,i) in target.holes" :key="i" class="finger" :class="hole"></span></div>
          <p class="fine">{{ describeFingering(target.holes) }} <span v-if="!target.reported">Reference fingering; verify on your flute.</span></p>
        </div>
        <div class="detector" :class="{ tuned: inTune && active && !release }">
          <small>Live pitch</small>
          <div class="note-big">{{ active ? reading?.nearest.name ?? '—' : '—' }}</div>
          <small>{{ active && latest !== null ? latest.toFixed(2) + ' Hz' : 'Waiting for sound' }} <span v-if="active && cents !== null"> · {{ cents > 0 ? '+' : '' }}{{ cents.toFixed(1) }} cents from target</span></small>
          <div class="meter" :style="{ background: 'linear-gradient(90deg,#e8d7cb 0% '+(50-meterBand)+'%,#c9e6d8 '+(50-meterBand)+'% '+(50+meterBand)+'%,#e8d7cb '+(50+meterBand)+'% 100%)' }"><span class="zero"></span><span v-if="active && cents !== null" class="needle" :style="{ left: meterPosition + '%' }"></span></div>
          <div class="meter-labels"><span>Flat</span><span>In tune ±{{ tolerance }}¢</span><span>Sharp</span></div>
          <div class="hold-label"><span>{{ release && active ? 'Stop blowing briefly' : 'Hold steady' }}{{ release && active ? '' : ' · '+(target.units*holdSeconds)+' s' }}</span><strong>{{ (progress*target.units*holdSeconds).toFixed(1) }} / {{ target.units*holdSeconds }} s</strong></div>
          <progress :value="progress" max="1" aria-label="Steady note progress"></progress>
        </div>
      </div>
      </div>
      <PracticeCamera ref="cameraTools" :active="active" :title="exerciseName(exercise)+' · '+ragaName(raga)+' · '+sa.name" @record-ready="recordReady=$event" />
      <div v-if="result" class="section-top completion-banner"><strong>Exercise complete · {{ result.score }}/100</strong><a href="#progress">View saved progress →</a></div>
      <div class="audio-opt"><label><input type="checkbox" v-model="saveAudio" :disabled="active||savingAudio"> Save practice audio</label><span v-if="recordingAudio">● Recording microphone</span><span v-else-if="savingAudio">Saving audio…</span><span v-else>{{ audioNotice }}</span></div>
      <div class="practice-actions">
        <p role="status" :class="{ error: state === 'error' }">{{ feedback }}</p>
        <button v-if="active" class="action secondary" @click="reset">{{ state === 'requesting' ? 'Cancel' : 'Stop & save' }}</button>
        <button v-else class="action" :disabled="savingAudio" @click="begin">{{ recordReady ? 'Start practice & record' : result ? 'Practice again' : 'Start practice' }}</button>
      </div>
      <p v-if="savedNotice" role="status" class="fine">{{ savedNotice }}</p>
      <p v-else-if="active && state === 'listening'" class="fine">{{ saveError ? 'Unable to save to browser storage.' : 'Practice is saved automatically, even if you stop early.' }}</p>
      <p class="fine">Hold each note within ±{{ tolerance }} cents for {{ holdSeconds }} second(s) per unit (×2 = {{ 2*holdSeconds }} seconds). No time limit or rhythm penalty. Reference playback is disabled while listening.</p>
    </div>
    <PracticeAudioLibrary :scope="audioScope" :revision="audioRevision" :active="active||savingAudio" />
    <div v-if="result" class="exercise-panel results">
      <div class="section-top"><h2>Session results</h2><strong class="score">{{ result.score }} / 100</strong></div>
      <div class="metrics"><div v-for="metric in (['accuracy','intonation','stability'] as const)" :key="metric"><small>{{ metric === 'accuracy' ? 'Note accuracy' : metric === 'intonation' ? 'Intonation' : 'Stability' }}</small><strong>{{ result[metric] }}%</strong><progress :value="result[metric]" max="100"></progress></div></div>
      <div class="table-scroll"><table><thead><tr><th>Swara</th><th>Accuracy</th><th>Pitch error</th><th>Stability</th><th>Hold</th><th>Time to hold</th></tr></thead><tbody><tr v-for="(note,i) in result.notes" :key="i"><td>{{ resultSequence[i]?.symbols[0] }} · {{ resultSequence[i]?.name }}</td><td>{{ note.accuracy }}%</td><td>{{ note.meanError > 0 ? '+' : '' }}{{ note.meanError }} cents</td><td>{{ note.stability }}%</td><td>{{ seconds(note.holdMs) }}</td><td>{{ seconds(note.acquisitionMs) }}</td></tr></tbody></table></div>
      <p class="fine">Time to hold measures the wait until the successful steady note begins, not the exact silence between notes. Timing is not scored.</p>
    </div>
    <div class="exercise-panel">
      <div class="section-top"><h2>This exercise’s history</h2><a href="#progress">View progress →</a><span>{{ lessonHistory.length }} completed · {{ lessonAttempts.length }} incomplete</span></div>
      <p v-if="saveError" class="error" role="alert">Browser storage is unavailable. This session is visible but may not survive refresh.</p>
      <p v-if="!lessonHistory.length" class="fine">No completed sessions yet.</p>
      <template v-else>
        <div class="metrics"><div><small>Best score</small><strong>{{ Math.max(...lessonHistory.map(h => h.score)) }}%</strong></div><div><small>Practice time</small><strong>{{ Math.round((lessonHistory.reduce((sum,h) => sum+h.durationMs,0)+lessonAttempts.reduce((sum,h)=>sum+h.durationMs,0))/1000) }} s</strong></div><div><small>Latest score</small><strong>{{ lessonHistory[0].score }}%</strong></div></div>
        <div class="table-scroll"><table><thead><tr><th>Date</th><th>Exercise</th><th>Raga</th><th>Settings</th><th>Score</th><th>Details</th></tr></thead><tbody><tr v-for="(item,i) in lessonHistory" :key="i"><td>{{ new Date(item.date).toLocaleString(undefined,{dateStyle:'short',timeStyle:'short'}) }}</td><td>{{ exerciseName(item.exercise) }}</td><td>{{ ragaName(item.raga) }}</td><td>{{ practiceSettings(item.exercise,item.settings).repetitions }}× · {{ practiceSettings(item.exercise,item.settings).holdSeconds }} s · {{ difficultyFor(item.settings?.difficulty).name }}</td><td>{{ item.score }}%</td><td><button class="action secondary" :disabled="active" @click="showResult(item)">View result</button></td></tr></tbody></table></div>
      </template>
      <div v-if="lessonAttempts.length" class="table-scroll"><table><thead><tr><th>Incomplete attempt</th><th>Notes completed</th><th>Time</th><th>Note feedback</th></tr></thead><tbody><tr v-for="item in lessonAttempts" :key="item.id"><td>{{ new Date(item.date).toLocaleString(undefined,{dateStyle:'short',timeStyle:'short'}) }}</td><td>{{ item.completedNotes }} / {{ item.totalNotes }}</td><td>{{ seconds(item.durationMs) }}</td><td><AttemptFeedback :attempt="item" /></td></tr></tbody></table></div>
      <p class="fine">The latest 100 attempts and completed sessions are saved on this browser only. Optional camera recordings are saved separately on this device.</p>
    </div>
    <details class="scoring"><summary>How scoring works</summary><p>Note accuracy (40%): fraction of detected voiced readings within 50 cents of the requested pitch during attempts. Silence is excluded. Absolute beginner allows notes within 60 cents to pass; the stricter accuracy metric remains comparable with older sessions. Intonation (35%): average absolute pitch error during a successful hold. Stability (25%): variation in pitch during that hold. These are beginner practice estimates using equal-tempered reference pitches, not a complete assessment of Carnatic tone or gamakas.</p></details>
    </template>
    <OrnamentPractice v-else-if="practiceMode==='ornament'" :key="raga" :cards="practiceCards(raga,scale)" :scope="['ornament',bansuri?'bansuri':'carnatic',sa.frequency.toFixed(2),raga].join(':')" @active="rhythmActive=$event" @start="startRhythm" />
    <RhythmPractice v-else-if="practiceMode==='rhythm'" :key="audioScope" :notes="rhythmNotes" :full-sequence="isAlankar(exercise)" :scope="audioScope+':rhythm'" :title="(exerciseName(exercise)??exercise)+' · '+sa.name" @active="rhythmActive=$event" @start="startRhythm" />
  </section>
</template>
<style scoped>
.guided{display:grid;gap:12px;margin-bottom:12px}.setup,.exercise-panel{border:1px solid var(--line);border-radius:10px;padding:14px;background:white}.setup{display:flex;flex-wrap:wrap;align-items:end;gap:12px;background:#f8faf9}.setup label{display:grid;gap:5px;flex:1 1 180px;font-size:12px;font-weight:650;color:var(--muted)}.setup select{width:100%;padding:8px;border:1px solid #c9d9d4;border-radius:6px;background:white;color:#243c38}.setup-tonic{display:grid;gap:5px;padding:4px 8px;color:var(--teal)}.setup-tonic small,small{font-size:12px;color:var(--muted)}.section-top{display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap}.section-top h2{font-size:17px;margin:0}.section-top>span{font-size:12px;color:var(--muted)}.sequence{display:grid;grid-template-columns:repeat(var(--count),minmax(0,1fr));gap:6px;margin:12px 0}.step{border:1px solid var(--line);border-radius:7px;display:grid;justify-items:center;gap:3px;padding:9px 4px;background:#f8faf9}.step strong{font-size:23px;color:var(--teal)}.step>span{font-size:12px;color:var(--muted)}.step.current{border:2px solid var(--teal);background:var(--pale);padding:8px 3px}.step.complete{background:#e6f5ea;border-color:#a6d5b5}.step .check{font-size:22px;color:var(--teal);height:32px}.live-grid{display:grid;grid-template-columns:1fr 1fr;gap:10px}.target,.detector{border:1px solid var(--line);border-radius:8px;padding:12px;min-width:0}.detector.tuned{background:#f0f9f3;border-color:#9ccdb0}.note-big{font-size:32px;font-weight:700;color:var(--teal);line-height:1.3}.note-big span{font-size:20px;color:#496861}.hole-labels,.flute-track{display:grid;grid-template-columns:repeat(9,minmax(0,1fr));align-items:center;justify-items:center;gap:2px;padding:0 6px;max-width:380px}.hole-labels{margin-top:10px;font-size:10px;color:var(--muted)}.flute-track{height:32px;border-radius:10px;background:linear-gradient(#e2bf86,#c09558 55%,#d8ad6b);border:1px solid #ae804a}.finger,.mouth{width:min(15px,95%);aspect-ratio:1;border-radius:50%;border:1px solid #6e5132;background:#fff4dd}.mouth,.finger.closed{background:#30281f}.finger.partial{background:linear-gradient(90deg,#30281f 50%,#fff4dd 50%)}.meter{position:relative;height:9px;background:linear-gradient(90deg,#e7ded0 25%,#b6ddc9 25%,#b6ddc9 75%,#e7ded0 75%);border-radius:7px;margin:15px 0 5px}.zero,.needle{position:absolute;left:50%;height:15px;top:-3px;width:1px;background:#718b7d}.needle{width:4px;background:var(--teal);border-radius:3px;transform:translateX(-50%)}.meter-labels,.hold-label{display:flex;justify-content:space-between;font-size:11px;color:var(--muted)}.hold-label{margin-top:15px}.guided progress{width:100%;height:9px;accent-color:var(--teal);display:block;margin-top:5px}.practice-actions{display:flex;justify-content:space-between;align-items:center;gap:12px;margin-top:12px}.practice-actions p{margin:0;font-size:13px;color:var(--teal);font-weight:650}.action{border:1px solid var(--teal);background:var(--teal);color:white;border-radius:6px;padding:9px 14px;font-size:13px;font-weight:650;white-space:nowrap}.action.secondary{background:white;color:var(--teal)}.error{color:#a52b23!important}.guided .fine{margin-top:8px;font-size:12px}.score{font-size:24px;color:var(--teal)}.metrics{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px;margin:12px 0}.metrics>div{border:1px solid var(--line);padding:10px;border-radius:7px;display:grid;gap:4px}.metrics strong{font-size:23px;color:var(--teal)}.guided table{font-size:12px}.guided th,.guided td{padding:8px 10px}.scoring{font-size:13px;color:var(--muted)}.scoring summary{cursor:pointer;color:var(--teal);font-weight:600}.scoring p{font-size:13px;margin-top:8px}@media(max-width:650px){.live-grid{grid-template-columns:1fr}.sequence{grid-template-columns:repeat(3,minmax(0,1fr))}.metrics strong{font-size:18px}.practice-actions{flex-wrap:wrap}}
.practice-options{margin-bottom:12px}.repetition-guide{margin:12px 0 6px;padding:10px 12px;background:#f0f7f4;border:1px solid #c9ded4;border-radius:7px}.repetition-guide strong{color:var(--teal);font-size:17px}.repetition-guide p{font-size:13px;margin:7px 0 0}.repetition-guide.release-prompt{background:#fff5e3;border-color:#d7b779}.completion-banner{padding:10px;background:#e6f5ea;border:1px solid #a6d5b5;border-radius:7px;color:var(--teal);margin:10px 0}.sequence-actions{display:flex;align-items:center;gap:12px;flex-wrap:wrap}.sequence-actions span{font-size:12px;color:var(--muted)}.step.preview{background:#e3f2ed;border-color:var(--teal);box-shadow:inset 0 0 0 1px var(--teal)}.action:disabled{opacity:.5;cursor:not-allowed}
.sequence.sarali-sequence{grid-template-columns:repeat(8,minmax(0,1fr));gap:4px}.sarali-sequence .step{min-height:53px;padding:5px 2px;gap:1px}.sarali-sequence .step strong{font-size:18px}.sarali-sequence .step>span{font-size:10px;white-space:nowrap}.sarali-sequence .step .check{height:auto;font-size:14px}.sequence.long-sequence{grid-template-columns:repeat(8,minmax(0,1fr))}.tala-panel details summary{cursor:pointer;color:var(--teal);font-weight:650;margin:8px 0}.beats{display:grid;grid-template-columns:repeat(8,minmax(0,1fr));gap:4px;margin:10px 0}.beats>div{border:1px solid var(--line);border-radius:5px;display:grid;justify-items:center;padding:5px 1px;min-width:0}.beats small{font-size:10px}.beats .beat-group{border-left:3px solid var(--teal)}.beats .beat-active{background:var(--teal);color:white}.beat-active small{color:white}@media(max-width:480px){.sarali-sequence .step strong{font-size:15px}.sarali-sequence .step>span{font-size:9px;white-space:normal;text-align:center}.sequence.long-sequence{grid-template-columns:repeat(4,minmax(0,1fr))}.beats small{font-size:8px}}
.game-layout{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:12px;align-items:start}.game-layout .live-grid{grid-template-columns:1fr}.game-layout:has(> :only-child){grid-template-columns:minmax(0,1fr)}@media(max-width:680px){.game-layout{grid-template-columns:1fr}}
.audio-opt{display:flex;align-items:center;flex-wrap:wrap;gap:10px;font-size:12px;color:var(--muted);margin-top:10px}.audio-opt label{display:flex;align-items:center;gap:6px}.audio-opt input{accent-color:var(--teal)}
</style>
