<script setup lang="ts">
import { computed,onBeforeUnmount,ref,watch } from 'vue'
import { difficulties, difficultyFor, defaultDifficulty } from './guidedPractice'
import { useMicrophonePitch } from './useMicrophonePitch'
import { recordSessionAudio } from './longNoteSessions'
import { saveAudioSession,type AudioSession } from './audioSessions'
import { buildRhythmSlots,buildTeentaalSlots,rhythmFrames,scoreRhythm,teenTaalBols,type RhythmNote,type RhythmSlot } from './rhythmAnalysis'
import { startRhythmClock,countInBeatOptions,defaultCountInBeats,type RhythmClock } from './rhythmClock'
import PracticeAudioLibrary from './PracticeAudioLibrary.vue'
import PracticeCamera from './PracticeCamera.vue'
const props=defineProps<{notes:RhythmNote[];scope:string;title:string;fullSequence?:boolean}>()
const emit=defineEmits<{active:[boolean];start:[]}>()
const bpm=ref(60),countInBeats=ref(defaultCountInBeats),subdivision=ref(1),repetitions=ref(props.fullSequence?1:3),cycles=ref(1),cycle=ref<'teentaal'|'metronome'>(props.fullSequence?'metronome':'teentaal'),volume=ref(60),pitchTolerance=ref(difficultyFor(defaultDifficulty).cents),latency=ref(0)
const preparing=ref(false),saving=ref(false),analyzeProgress=ref(0),notice=ref(''),revision=ref(0),now=ref(0),startAt=ref<number|null>(null),countInAt=ref<number|null>(null),latest=ref<number|null>(null)
const camera=ref<InstanceType<typeof PracticeCamera>|null>(null),videoSaving=ref(false)
const plan=computed(()=>cycle.value==='teentaal'?buildTeentaalSlots(props.notes,cycles.value,bpm.value,subdivision.value,0):buildRhythmSlots(props.notes,repetitions.value,bpm.value,subdivision.value,0))
const duration=computed(()=>{const last=plan.value.at(-1);return last?(cycle.value==='teentaal'?cycles.value*16*60/bpm.value:last.at+last.duration):0})
const elapsed=computed(()=>startAt.value===null?0:(now.value-startAt.value)/1000)
const currentIndex=computed(()=>elapsed.value<0?0:Math.max(0,Math.min(plan.value.length-1,plan.value.findIndex(s=>elapsed.value<s.at+s.duration)<0?plan.value.length-1:plan.value.findIndex(s=>elapsed.value<s.at+s.duration))))
const current=computed(()=>plan.value[currentIndex.value])
const count=computed(()=>countInAt.value===null||now.value<countInAt.value?countInBeats.value:Math.min(countInBeats.value,Math.max(1,Math.ceil(-elapsed.value*bpm.value/60))))
const activeBeat=computed(()=>startAt.value===null||elapsed.value<0||elapsed.value>=duration.value?-1:Math.floor(elapsed.value*bpm.value/60)%(cycle.value==='teentaal'?16:4))
const currentCycle=computed(()=>Math.min(cycles.value,Math.floor(Math.max(0,elapsed.value)*bpm.value/60/16)+1))
const progress=computed(()=>Math.min(1,Math.max(0,elapsed.value/Math.max(.01,duration.value))))
// Keep the entire scheduled plan in place: no replacing the row on each repetition.
const noteGroups=computed(()=>{
  const groups:{id:number;label:string;items:{slot:RhythmSlot;index:number;beat:string;hold:string}[]}[]=[]
  for(const [index,slot] of plan.value.entries()){
    const id=Math.floor((slot.beat-1+1e-8)/4),first=id*4+1
    let group=groups.at(-1)
    if(!group||group.id!==id){
      const local=cycle.value==='teentaal'?id%4*4+1:first
      group={id,label:(cycle.value==='teentaal'?'Cycle '+(Math.floor(id/4)+1)+' · ':'')+'Beats '+local+'–'+Math.min(local+3,cycle.value==='teentaal'?16:Math.ceil(duration.value*bpm.value/60)),items:[]}
      groups.push(group)
    }
    const beat=cycle.value==='teentaal'?(slot.beat-1)%16+1:slot.beat
    const hold=Number((slot.duration*bpm.value/60).toFixed(2))
    group.items.push({slot,index,beat:Number(beat.toFixed(2)).toString(),hold:hold>1?'Hold '+hold+' beats':''})
  }
  return groups
})
const notesViewport=ref<HTMLElement|null>(null)
const status=computed(()=>state.value==='error'?message.value:state.value==='requesting'?'Waiting for microphone…':saving.value?'Analyzing recorded note attacks… '+Math.round(analyzeProgress.value*100)+'%':active.value&&startAt.value!==null?(elapsed.value<0?'Count in · '+count.value:'Play '+current.value?.label+' on the beat'):notice.value||'Ready for the count-in.')
let context:AudioContext|null=null,clock:RhythmClock|null=null,timer:ReturnType<typeof setInterval>|null=null
let recorder:ReturnType<typeof recordSessionAudio>|null=null,draft:Omit<AudioSession,'audio'|'duration'>|null=null,slots:RhythmSlot[]=[],recordAt=0
let scoring:{bpm:number;subdivision:number;cycle:'teentaal'|'metronome';tolerance:number;latency:number}|null=null
let disposed=false
function closeClock(){clock?.stop();clock=null;if(timer!==null)clearInterval(timer);timer=null;const c=context;context=null;if(c&&c.state!=='closed')void c.close().catch(()=>{})}
async function finish(){
  const r=recorder,d=draft,p=slots,settings=scoring
  recorder=null;draft=null;scoring=null;slots=[]
  camera.value?.stopRecording();closeClock()
  startAt.value=null;countInAt.value=null;latest.value=null
  if(!r||!d||!settings)return
  saving.value=true;analyzeProgress.value=0
  const recordedDuration=Math.max(0,(performance.now()-recordAt)/1000)
  try{
    const audio=await r.stop()
    if(!audio)throw Error('No recording')
    let rhythm
    try{
      const measured=await rhythmFrames(audio,n=>{if(!disposed)analyzeProgress.value=n})
      rhythm=scoreRhythm(p,measured.frames,measured.duration,settings.bpm,settings.subdivision,settings.cycle,settings.tolerance,settings.latency)
    }catch{notice.value='Audio saved, but timing analysis could not be completed.'}
    await saveAudioSession({...d,audio,duration:recordedDuration,rhythm})
    revision.value++;notice.value=rhythm?'Rhythm session saved. Review your timing below.':'Recording saved without rhythm analysis.'
  }catch{notice.value='Could not save the rhythm session. Check browser storage and microphone.'}
  finally{saving.value=false}
}
function end(){void finish();stop()}
function listen(stream:MediaStream){
  try{
    if(!context||context.state!=='running')throw Error('Beat audio unavailable')
    recorder=recordSessionAudio(stream);recordAt=performance.now()
    const tempo=bpm.value,division=subdivision.value,pattern=cycle.value
    const total=duration.value
    clock=startRhythmClock(context,tempo,pattern,volume.value/100,total,countInBeats.value)
    startAt.value=clock.startAt;countInAt.value=clock.countInAt;now.value=performance.now()
    const offset=(clock.startAt-recordAt)/1000
    slots=plan.value.map(s=>({...s,at:s.at+offset}))
    scoring={bpm:tempo,subdivision:division,cycle:pattern,tolerance:pitchTolerance.value,latency:latency.value}
    draft={id:crypto.randomUUID(),key:props.scope,title:props.title+' · '+tempo+' BPM · '+division+' note(s)/beat'+(pattern==='teentaal'?' · '+cycles.value+' Teentaal cycle(s)':''),date:Date.now(),targets:slots.map(s=>({at:s.at,frequency:s.frequency,label:s.label})),tolerance:pitchTolerance.value}
    camera.value?.startRecording(stream)
    timer=setInterval(()=>{now.value=performance.now();if(startAt.value!==null&&elapsed.value>=total+.18)end()},25)
  }catch{notice.value='Could not start beat audio or recording. Check browser permissions.';end()}
}
const {state,message,start,stop}=useMicrophonePitch(()=>emit('start'),false,(f)=>{latest.value=f},listen)
const active=computed(()=>state.value==='listening'||state.value==='requesting')
const playing=computed(()=>active.value&&startAt.value!==null&&elapsed.value>=0&&elapsed.value<duration.value)
watch([currentIndex,playing],([index,isPlaying])=>{
  if(!isPlaying)return
  const viewport=notesViewport.value,card=viewport?.querySelector<HTMLElement>('[data-note-index="'+index+'"]')
  if(!viewport||!card)return
  // Follow the active card within the note sheet only; do not move the page.
  const outer=viewport.getBoundingClientRect(),inner=card.getBoundingClientRect()
  if(inner.bottom>outer.bottom)viewport.scrollTop+=inner.bottom-outer.bottom+12
  else if(inner.top<outer.top)viewport.scrollTop-=outer.top-inner.top+12
},{flush:'post'})
watch([plan,startAt],()=>{if(startAt.value===null||elapsed.value<0){if(notesViewport.value)notesViewport.value.scrollTop=0}},{flush:'post'})
watch([active,saving,videoSaving,preparing],()=>emit('active',active.value||saving.value||videoSaving.value||preparing.value),{immediate:true})
watch(state,s=>{if(s==='error'||s==='idle')void finish()},{flush:'sync'})
async function begin(){
  if(active.value||preparing.value||saving.value||videoSaving.value||!props.notes.length)return
  preparing.value=true
  notice.value='';now.value=performance.now()
  try{context=new AudioContext();await context.resume();if(disposed){closeClock();return}await start()}
  catch{closeClock();notice.value='Could not initialize beat audio.'}
  finally{preparing.value=false}
}
onBeforeUnmount(()=>{disposed=true;end()})
const pitchError=computed(()=>current.value&&latest.value!==null?1200*Math.log2(latest.value/current.value.frequency):null)
</script>
<template>
  <section class="rhythm-panel">
    <div class="rhythm-settings">
      <label>Beat guide<select v-model="cycle" :disabled="active||saving||preparing"><option value="teentaal">Teentaal · 16 beats</option><option value="metronome">Metronome · 4 beats</option></select></label>
      <label>Tempo <strong>{{ bpm }} BPM</strong><input type="range" min="30" max="120" step="5" v-model.number="bpm" :disabled="active||saving||preparing"></label>
      <label>Count-in<select v-model.number="countInBeats" :disabled="active||saving||preparing"><option v-for="n in countInBeatOptions" :key="n" :value="n">{{ n }} beats · {{ Number((n*60/bpm).toFixed(1)) }} s</option></select></label>
      <label>Notes per beat<select v-model.number="subdivision" :disabled="active||saving||preparing"><option :value="1">1</option><option :value="2">2</option><option :value="4">4</option></select></label>
      <label v-if="cycle==='teentaal'">Teentaal cycles<select v-model.number="cycles" :disabled="active||saving||preparing"><option v-for="n in [1,2,3,4,5,10]" :key="n" :value="n">{{ n }} × 16 beats ({{ n*16 }} beats)</option></select></label>
      <label v-else>Repeat sequence<select v-model.number="repetitions" :disabled="active||saving||preparing"><option v-for="n in [1,2,3,4,5,10]" :key="n" :value="n">{{ n }}×</option></select></label>
      <label>Pitch tolerance<select v-model.number="pitchTolerance" :disabled="active||saving||preparing"><option v-for="d in difficulties" :key="d.id" :value="d.cents">{{ d.name }} · ±{{ d.cents }}¢</option></select></label>
      <label>Beat volume <strong>{{ volume }}%</strong><input type="range" min="0" max="100" step="5" v-model.number="volume" :disabled="active||saving||preparing"></label>
    </div>
    <div class="cycle"><div class="head"><h3>{{ cycle==='teentaal'?'Teentaal':'Metronome' }}</h3><span>{{ cycle==='teentaal'?(active?'Cycle '+currentCycle+' of '+cycles+' · ':cycles*16+' beats · '):'' }}{{ duration.toFixed(1) }} s playing · {{ countInBeats }}-beat count-in</span></div>
      <div class="rhythm-beats" :class="{four:cycle==='metronome'}"><div v-for="(bol,i) in cycle==='teentaal'?teenTaalBols:['Beat','Beat','Beat','Beat']" :key="i" :class="{lit:active&&activeBeat===i,accent:i%4===0,khali:cycle==='teentaal'&&i===8}"><small>{{ i+1 }}{{ cycle==='teentaal'&&i===0?' · Sam':cycle==='teentaal'&&i===8?' · Khali':'' }}</small><strong>{{ bol }}</strong></div></div>
      <div class="count" :class="{playing:active&&elapsed>=0}"><span v-if="active&&startAt!==null&&elapsed<0">Get ready · position your fingers</span><strong>{{ active&&startAt!==null&&elapsed<0?count:current?.label??'—' }}</strong><small v-if="active&&elapsed>=0">{{ pitchError===null?'Waiting for flute':(pitchError>0?'+':'')+pitchError.toFixed(0)+'¢' }}</small></div>
      <div class="sequence-head"><h4>Full note sequence</h4><span>{{ playing?'Note '+(currentIndex+1)+' of '+plan.length:plan.length+' notes' }}</span></div>
      <div ref="notesViewport" class="note-sheet" tabindex="0" aria-label="Full scheduled note sequence, in playing order">
        <section v-for="group in noteGroups" :key="group.id" class="note-group">
          <h5>{{ group.label }}</h5>
          <div class="notes">
            <div v-for="item in group.items" :key="item.index" :data-note-index="item.index" class="note-card"
              :class="{selected:playing&&item.index===currentIndex,passed:playing&&item.index<currentIndex,first:active&&startAt!==null&&elapsed<0&&item.index===0}"
              :aria-current="playing&&item.index===currentIndex?'step':undefined">
              <small>Beat {{ item.beat }}</small><strong>{{ item.slot.label.split(' · ')[0] }}</strong><span>{{ item.slot.label.split(' · ').slice(1).join(' · ') }}</span><small v-if="item.hold">{{ item.hold }}</small>
            </div>
          </div>
        </section>
      </div>
      <progress :value="progress" max="1"></progress>
      <div class="head"><span role="status">{{ status }}</span><button v-if="active" type="button" @click="end">Stop &amp; save</button><button v-else type="button" :disabled="saving||preparing||videoSaving||!notes.length" @click="begin">Start rhythm practice</button></div>
    </div>
    <details><summary>Timing calibration (optional)</summary><label>Subtract estimated device delay (ms)<input type="number" v-model.number="latency" min="-300" max="500" step="10" :disabled="active||saving||preparing"></label><p>Keep at 0 unless you've measured a consistent recording delay. The timing score is an estimate, not a calibrated measurement.</p></details>
    <p v-if="fullSequence&&cycle==='teentaal'" class="hint">For the full alankar, select enough cycles to include all {{ notes.length }} notes, or use Metronome to play the entire sequence exactly.</p>
    <p v-if="cycle==='teentaal'" class="hint">The exercise repeats to fill every 16-beat cycle. The final note ends at the session boundary.</p>
    <p class="hint">Use headphones for the synthesized beat guide (not a recorded tabla). Play each new note on its highlighted beat, including a brief articulation for repeated notes. Audio is recorded automatically for timing analysis and stays on this device.</p>
    <PracticeCamera ref="camera" :active="active" :title="title+' · rhythm'" @record-busy="videoSaving=$event"/>
    <PracticeAudioLibrary :scope="scope" :revision="revision" :active="active||saving"/>
  </section>
</template>
<style scoped>
.rhythm-panel{display:grid;gap:12px;padding:14px;border:1px solid var(--line);border-radius:10px;background:white;min-width:0}.rhythm-settings{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:12px}.rhythm-settings label,.rhythm-panel details label{display:grid;gap:6px;color:var(--muted);font-size:12px}.rhythm-settings select,.rhythm-panel input[type=number]{padding:8px;background:white;border:1px solid var(--line);border-radius:6px;color:#243c38;font:inherit}.rhythm-panel input[type=range],.rhythm-panel progress{width:100%;accent-color:var(--teal)}.cycle{border:1px solid var(--line);background:#f8faf9;border-radius:9px;padding:13px;display:grid;gap:12px}.head{display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap}.head h3{font-size:16px;margin:0;color:#243c38}.head span,.hint,.rhythm-panel details{font-size:13px;color:var(--muted);margin:0}.rhythm-beats{display:grid;grid-template-columns:repeat(8,minmax(0,1fr));gap:5px}.rhythm-beats.four{grid-template-columns:repeat(4,minmax(0,1fr))}.rhythm-beats>div{display:grid;gap:5px;text-align:center;border:1px solid var(--line);background:white;border-radius:5px;padding:7px 2px}.rhythm-beats small{font-size:10px;color:var(--muted)}.rhythm-beats strong{font-size:14px;color:#405a56}.rhythm-beats .accent{border-left:3px solid #80b0a2}.rhythm-beats .khali{border-left-color:#bd9b66}.rhythm-beats .lit{background:var(--teal);border-color:var(--teal)}.rhythm-beats .lit strong,.rhythm-beats .lit small{color:white}.count{display:grid;justify-items:center;gap:4px;min-height:88px;background:white;border:1px solid var(--line);border-radius:8px;padding:10px}.count strong{font-size:36px;color:var(--teal)}.count span,.count small{font-size:12px;color:var(--muted)}.sequence-head{display:flex;justify-content:space-between;align-items:center;gap:8px}.sequence-head h4{font-size:15px;margin:0;color:#243c38}.sequence-head span{font-size:12px;color:var(--muted)}.note-sheet{display:grid;gap:10px;max-height:420px;overflow:auto;overscroll-behavior:contain;padding:4px 5px 8px 0}.note-group{display:grid;gap:5px}.note-group h5{margin:0;font-size:11px;color:var(--muted);font-weight:650}.notes{display:flex;gap:5px;flex-wrap:wrap}.note-card{min-width:68px;display:grid;justify-items:center;align-content:start;gap:3px;padding:6px 8px;background:white;border:1px solid var(--line);border-radius:6px;color:#45615b;box-sizing:border-box}.note-card strong{font-size:18px;line-height:1.2;color:#244b44}.note-card small,.note-card span{font-size:11px;color:var(--muted)}.note-card.selected{background:var(--teal);border-color:var(--teal);box-shadow:0 0 0 2px #a7d6c8}.note-card.selected strong,.note-card.selected small,.note-card.selected span{color:white}.note-card.passed{background:#e5eee9}.note-card.first{outline:2px solid var(--teal);outline-offset:-2px}.rhythm-panel button{border:1px solid var(--teal);background:var(--teal);color:white;border-radius:6px;padding:9px 14px;font:inherit;font-size:13px}.rhythm-panel button:disabled{opacity:.5}.rhythm-panel details summary{cursor:pointer;color:var(--teal)}@media(max-width:650px){.rhythm-settings{grid-template-columns:repeat(2,minmax(0,1fr))}.rhythm-beats{grid-template-columns:repeat(4,minmax(0,1fr))}}
</style>