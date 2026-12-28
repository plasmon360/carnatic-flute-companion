<script setup lang="ts">
import {computed,ref,watch,onBeforeUnmount} from 'vue'
import {useMicrophonePitch} from './useMicrophonePitch'
import {recordSessionAudio} from './longNoteSessions'
import {saveAudioSession,type AudioSession} from './audioSessions'
import {startRhythmClock,countInBeatOptions,defaultCountInBeats,type RhythmClock} from './rhythmClock'
import {teenTaalBols} from './rhythmAnalysis'
import {analyzeOrnament,ornamentFrames,ornamentDuration,beatSeconds,glideDuration,type OrnamentSpec,type OrnamentKind} from './ornamentAnalysis'
import OrnamentContour from './OrnamentContour.vue'
import PracticeAudioLibrary from './PracticeAudioLibrary.vue'
import PracticeCamera from './PracticeCamera.vue'
const props=defineProps<{cards:{degree:number;frequency:number;name:string;symbols:readonly string[]}[];scope:string}>()
const emit=defineEmits<{active:[boolean];start:[]}>()
const kind=ref<OrnamentKind>('meend'),pair=ref('0:1'),reverse=ref(false),bpm=ref(60),cycles=ref(1),countIn=ref(defaultCountInBeats),speed=ref(1),volume=ref(60),glideMode=ref('0.5'),customGlide=ref(500)
const pairs=computed(()=>[[0,1],[1,2],[2,3],[0,2],[4,5],[5,6]].flatMap(([a,b])=>{const from=props.cards.find(n=>n.degree===a),to=props.cards.find(n=>n.degree===b);return from&&to?[{id:a+':'+b,from,to}]:[]}))
const label=(n:{name:string;symbols:readonly string[]})=>n.symbols[0]+' · '+n.name
const spec=computed<OrnamentSpec>(()=>{const p=pairs.value.find(x=>x.id===pair.value)??pairs.value[0];const from=reverse.value?p.to:p.from,to=reverse.value?p.from:p.to;return {kind:kind.value,fromLabel:label(from),toLabel:label(to),fromHz:from.frequency,toHz:to.frequency,bpm:bpm.value,cycles:cycles.value,oscPerBeat:kind.value==='andolan'?.5:speed.value,...(kind.value==='meend'?(glideMode.value==='custom'?{glideMs:customGlide.value}:{glideBeats:Number(glideMode.value)}):{})}})
const locked=computed(()=>active.value||saving.value||preparing.value||videoSaving.value)
const saving=ref(false),preparing=ref(false),videoSaving=ref(false),revision=ref(0),analysisProgress=ref(0),notice=ref(''),now=ref(0),startAt=ref<number|null>(null),latest=ref<number|null>(null)
const camera=ref<InstanceType<typeof PracticeCamera>|null>(null)
const elapsed=computed(()=>startAt.value===null?0:(now.value-startAt.value)/1000)
const beat=computed(()=>startAt.value===null||elapsed.value<0||elapsed.value>=ornamentDuration(spec.value)?-1:Math.floor(elapsed.value/beatSeconds(spec.value))%16)
const phraseTime=computed(()=>Math.max(0,elapsed.value)%(8*beatSeconds(spec.value)))
const phraseBeat=computed(()=>Math.floor(phraseTime.value/beatSeconds(spec.value)))
const count=computed(()=>Math.min(countIn.value,Math.max(1,Math.ceil(-elapsed.value/beatSeconds(spec.value)))))
const phase=computed(()=>startAt.value===null?'Ready':elapsed.value<0?'Get ready · position your fingers':phraseBeat.value===0?'Hold '+spec.value.fromLabel:phraseBeat.value<3&&(kind.value!=='meend'||phraseTime.value<beatSeconds(spec.value)+glideDuration(spec.value))?(kind.value==='meend'?'Glide to '+spec.value.toLabel:'Move between the two notes'):phraseBeat.value<4?'Settle on '+(kind.value==='meend'?spec.value.toLabel:spec.value.fromLabel):'Rest · breathe and reset')
let context:AudioContext|null=null,clock:RhythmClock|null=null,timer:ReturnType<typeof setInterval>|null=null,recorder:ReturnType<typeof recordSessionAudio>|null=null,draft:Omit<AudioSession,'audio'|'duration'>|null=null,recordAt=0,offset=0,sessionSpec:OrnamentSpec|null=null,disposed=false
function closeClock(){clock?.stop();clock=null;if(timer!==null)clearInterval(timer);timer=null;const c=context;context=null;if(c&&c.state!=='closed')void c.close().catch(()=>{})}
async function finish(){
 const r=recorder,d=draft,s=sessionSpec,delay=offset;recorder=null;draft=null;sessionSpec=null
 camera.value?.stopRecording();closeClock();startAt.value=null;latest.value=null
 if(!r||!d||!s)return
 saving.value=true;analysisProgress.value=0
 const recordedDuration=Math.max(0,(performance.now()-recordAt)/1000)
 try{
   const audio=await r.stop();if(!audio)throw Error('No recording')
   let ornament
   try{const data=await ornamentFrames(audio,p=>{if(!disposed)analysisProgress.value=p},s.kind);ornament=analyzeOrnament(s,data.frames,data.duration,delay)}catch{notice.value='Audio saved without contour analysis.'}
   await saveAudioSession({...d,audio,duration:recordedDuration,ornament})
   revision.value++;notice.value=ornament?'Session saved. Review the analyzed phrases below.':'Recording saved without contour analysis.'
 }catch{notice.value='Could not save the session. Check microphone and browser storage.'}
 finally{saving.value=false}
}
function end(){void finish();stop()}
function listen(stream:MediaStream){
 try{
  if(!context||context.state!=='running')throw Error('Beat audio unavailable')
  recorder=recordSessionAudio(stream);recordAt=performance.now();sessionSpec={...spec.value}
  const total=ornamentDuration(sessionSpec)
  clock=startRhythmClock(context,sessionSpec.bpm,'teentaal',volume.value/100,total,countIn.value)
  startAt.value=clock.startAt;offset=(clock.startAt-recordAt)/1000;now.value=performance.now()
  draft={id:crypto.randomUUID(),key:props.scope,title:sessionSpec.kind+' · '+sessionSpec.fromLabel+' → '+sessionSpec.toLabel+' · '+sessionSpec.bpm+' BPM',date:Date.now(),targets:[],tolerance:null}
  camera.value?.startRecording(stream)
  timer=setInterval(()=>{now.value=performance.now();if(startAt.value!==null&&elapsed.value>=total+.18)end()},25)
 }catch{notice.value='Could not start the beat guide or recording.';end()}
}
const {state,message,start,stop}=useMicrophonePitch(()=>emit('start'),false,f=>{latest.value=f},listen)
const active=computed(()=>state.value==='listening'||state.value==='requesting')
watch(locked,v=>emit('active',v),{immediate:true})
watch(state,s=>{if(s==='idle'||s==='error')void finish()},{flush:'sync'})
async function begin(){if(locked.value||!pairs.value.length)return;preparing.value=true;notice.value=''
 try{context=new AudioContext();await context.resume();if(disposed){closeClock();return}await start()}
 catch{closeClock();notice.value='Could not start audio.'}
 finally{preparing.value=false}
}
onBeforeUnmount(()=>{disposed=true;end()})
</script>
<template>
 <section class="ornament-panel">
   <div class="settings">
     <label>Technique<select v-model="kind" :disabled="locked"><option value="meend">Meend · glide</option><option value="andolan">Andolan · slow oscillation</option><option value="gamak">Gamak · controlled excursions</option></select></label>
     <label>Notes<select v-model="pair" :disabled="locked"><option v-for="p in pairs" :key="p.id" :value="p.id">{{ label(p.from) }} ↔ {{ label(p.to) }}</option></select></label>
     <label>Direction<select v-model="reverse" :disabled="locked"><option :value="false">Start lower</option><option :value="true">Start higher</option></select></label>
     <label>Tempo · {{ bpm }} BPM<input type="range" v-model.number="bpm" min="30" max="180" step="5" :disabled="locked"></label>
     <label v-if="kind==='meend'">Glide duration<select v-model="glideMode" :disabled="locked"><option value="0.25">Fast · quarter beat</option><option value="0.5">Normal · half beat (default)</option><option value="1">Slow · one beat</option><option value="2">Extended · two beats</option><option value="custom">Custom milliseconds</option></select></label>
     <label v-if="kind==='meend'&&glideMode==='custom'">Custom duration (ms)<input type="number" v-model.number="customGlide" min="50" :max="Math.floor(120000/bpm)" step="10" :disabled="locked"><small>Effective duration: {{ Math.round(glideDuration(spec)*1000) }} ms (maximum two beats)</small></label>
     <label>Teentaal cycles<select v-model.number="cycles" :disabled="locked"><option v-for="n in [1,2,3,4]" :key="n" :value="n">{{ n }} × 16 beats · {{ n*2 }} phrases</option></select></label>
     <label>Count-in<select v-model.number="countIn" :disabled="locked"><option v-for="n in countInBeatOptions" :key="n" :value="n">{{ n }} beats · {{ Number((n*60/bpm).toFixed(1)) }} s</option></select></label>
     <label v-if="kind==='gamak'">Excursions per beat<select v-model.number="speed" :disabled="locked"><option :value="1">1 · slow</option><option :value="2">2 · faster</option></select></label>
     <label>Beat volume · {{ volume }}%<input type="range" v-model.number="volume" min="0" max="100" :disabled="locked"></label>
   </div>
   <div class="play-box">
    <div class="header"><h2>{{ kind==='meend'?'Meend':kind==='andolan'?'Andolan':'Gamak' }} · {{ spec.fromLabel }} {{ kind==='meend'?'→':'↔' }} {{ spec.toLabel }}</h2><small>{{ ornamentDuration(spec).toFixed(1) }} s · {{ cycles*2 }} phrases<span v-if="kind==='meend'"> · {{ Math.round(glideDuration(spec)*1000) }} ms glide</span></small></div>
    <div class="beats"><div v-for="(bol,i) in teenTaalBols" :key="i" :class="{on:beat===i,rest:i%8>=4,accent:i%4===0}"><small>{{ i+1 }}</small><strong>{{ bol }}</strong></div></div>
    <div class="phase"><small>{{ phase }}</small><strong v-if="active&&startAt!==null&&elapsed<0">{{ count }}</strong><strong v-else-if="active&&startAt!==null">{{ phraseBeat>=4?'Rest':latest===null?'—':latest.toFixed(1)+' Hz' }}</strong><strong v-else>{{ spec.fromLabel }}</strong></div>
    <OrnamentContour :spec="spec" :cursor="active&&elapsed>=0&&phraseBeat<4?phraseTime:null"/>
    <progress :max="ornamentDuration(spec)" :value="Math.max(0,Math.min(elapsed,ornamentDuration(spec)))"/>
    <div class="header"><span role="status">{{ state==='error'?message:saving?'Analyzing pitch · '+Math.round(analysisProgress*100)+'%':state==='requesting'?'Waiting for microphone…':active?phase:notice||'Ready to practice' }}</span><button v-if="active" @click="end">Stop &amp; save</button><button v-else :disabled="locked" @click="begin">Start ornament practice</button></div>
   </div>
   <p class="hint">{{ kind==='meend'?'Hold for one beat, glide for '+Math.round(glideDuration(spec)*1000)+' ms, settle on the destination until beat 5, then rest for four beats. Keep the air flowing; the guide is a training target, not a raga rule.':kind==='andolan'?'One beat to establish, one slow excursion over two beats, one beat to settle, then four beats of rest.':'One beat to establish, two beats for controlled excursions, one to settle, then four beats of rest.' }} Use headphones to keep the beat guide out of your recording.</p>
   <PracticeCamera ref="camera" :active="active" :title="kind+' · '+spec.fromLabel+' → '+spec.toLabel" @record-busy="videoSaving=$event"/>
   <PracticeAudioLibrary :scope="scope" :revision="revision" :active="active||saving"/>
 </section>
</template>
<style scoped>
.ornament-panel{display:grid;gap:12px;padding:14px;border:1px solid var(--line);border-radius:9px;background:white;min-width:0}.settings{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:12px}.settings label{display:grid;gap:6px;font-size:12px;color:var(--muted)}.settings select{padding:8px;border:1px solid var(--line);background:white;border-radius:6px;color:#243c38;font:inherit;max-width:100%}.settings input,progress{accent-color:var(--teal);width:100%}.play-box{display:grid;gap:10px;padding:12px;background:#f7faf8;border:1px solid var(--line);border-radius:8px}.header{display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap}.header h2{font-size:16px;margin:0;color:#243c38}.header small,.header span,.hint{font-size:12px;color:var(--muted);margin:0}.beats{display:grid;grid-template-columns:repeat(8,minmax(0,1fr));gap:4px}.beats>div{display:grid;text-align:center;border:1px solid var(--line);padding:5px 2px;border-radius:4px;background:white;gap:3px}.beats small{font-size:10px;color:var(--muted)}.beats strong{font-size:13px;color:#38594c}.beats .rest{background:#e9ecea}.beats .accent{border-left:3px solid #8ab5a6}.beats .on{background:var(--teal)}.beats .on strong,.beats .on small{color:white}.phase{display:grid;justify-items:center;gap:4px;padding:12px;background:white;border:1px solid var(--line);border-radius:6px}.phase small{font-size:12px;color:var(--muted)}.phase strong{font-size:25px;color:var(--teal)}button{background:var(--teal);color:white;border:1px solid var(--teal);border-radius:6px;font:inherit;font-size:13px;padding:9px 14px}button:disabled{opacity:.5}@media(max-width:650px){.settings{grid-template-columns:repeat(2,minmax(0,1fr))}.beats{grid-template-columns:repeat(4,minmax(0,1fr))}}
</style>