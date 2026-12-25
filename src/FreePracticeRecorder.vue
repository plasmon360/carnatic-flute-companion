<script setup lang="ts">
import { computed,onBeforeUnmount,ref,watch } from 'vue'
import { useMicrophonePitch } from './useMicrophonePitch'
import { recordSessionAudio } from './longNoteSessions'
import { saveAudioSession } from './audioSessions'
import PracticeAudioLibrary from './PracticeAudioLibrary.vue'
import PracticeCamera from './PracticeCamera.vue'
const emit=defineEmits<{start:[]}>()
const cameraTools=ref<InstanceType<typeof PracticeCamera>|null>(null),videoReady=ref(false),videoSaving=ref(false)
let recorder:ReturnType<typeof recordSessionAudio>|null=null,started=0
const recording=ref(false),saving=ref(false),revision=ref(0),status=ref(''),elapsed=ref(0)
const {state,message,start,stop}=useMicrophonePitch(()=>emit('start'),false,(_f,now)=>{if(recording.value)elapsed.value=(now-started)/1000},stream=>{
  try{recorder=recordSessionAudio(stream);started=performance.now();recording.value=true;cameraTools.value?.startRecording(stream)}catch{status.value='Audio recording is unavailable in this browser.';stop()}
})
const active=computed(()=>state.value==='listening'||state.value==='requesting')
async function finish(){
  const r=recorder;recorder=null;recording.value=false
  if(!r)return
  saving.value=true
  const duration=Math.max(0,(performance.now()-started)/1000)
  try{const audio=await r.stop();if(!audio)throw Error('empty recording');await saveAudioSession({id:crypto.randomUUID(),key:'free',title:'Free practice',date:Date.now()-duration*1000,duration,audio,targets:[],tolerance:null});revision.value++;status.value='Recording saved.'}
  catch{status.value='Could not save audio. Check available browser storage.'}finally{saving.value=false}
}
function end(){cameraTools.value?.stopRecording();void finish();stop()}
function begin(){elapsed.value=0;status.value='';void start()}
watch(state,s=>{if(s==='idle'||s==='error'){cameraTools.value?.stopRecording();void finish()}})
onBeforeUnmount(end)
</script>
<template>
  <section class="free"><div class="record-head"><div><strong>{{ Math.floor(elapsed/60) }}:{{ String(Math.floor(elapsed%60)).padStart(2,'0') }}</strong><p>{{ state==='error'?message:recording?'● Recording flute audio':state==='requesting'?'Requesting microphone…':saving?'Saving recording…':status||'Ready to record' }}</p></div><button v-if="active" type="button" @click="end">Stop &amp; save</button><button v-else type="button" :disabled="saving||videoSaving" @click="begin">{{ videoReady?'Start audio & video':'Start audio recording' }}</button></div><PracticeCamera ref="cameraTools" :active="active" title="Free practice" auto-arm prefer-mp4 @record-ready="videoReady=$event" @record-busy="videoSaving=$event" /><PracticeAudioLibrary scope="free" :revision="revision" :active="active||saving"/></section>
</template>
<style scoped>.free{display:grid;gap:14px}.record-head{display:flex;justify-content:space-between;align-items:center;gap:12px;padding:18px;border:1px solid var(--line);background:white;border-radius:9px}.record-head strong{font-size:34px;color:var(--teal);font-variant-numeric:tabular-nums}.record-head p{font-size:13px;color:var(--muted);margin:4px 0 0}.record-head button{background:var(--teal);color:white;border:0;border-radius:6px;padding:10px;font:inherit;white-space:nowrap}.record-head button:disabled{opacity:.5}</style>