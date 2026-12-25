<script setup lang="ts">
import { computed, onMounted, onBeforeUnmount, ref, shallowRef, watch } from 'vue'
import { chooseRecordingFormat, deleteRecording, loadRecordings, recordingFilename, storeRecording, type PracticeClip } from './practiceRecordings'
const props=defineProps<{active:boolean; title:string; autoArm?:boolean; preferMp4?:boolean}>()
const emit=defineEmits<{ 'record-ready':[ready:boolean]; 'record-busy':[busy:boolean] }>()
const camera=shallowRef<MediaStream|null>(null)
const preview=ref<HTMLVideoElement|null>(null)
const enablePending=ref(false)
const armed=ref(false)
const recording=ref(false)
const saving=ref(false)
const notice=ref('')
const clips=shallowRef<PracticeClip[]>([])
const unsaved=shallowRef<PracticeClip[]>([])
const selected=ref('')
const replayUrl=ref('')
const showRecordings=ref(false)
const supported=typeof MediaRecorder!=='undefined'
const ready=computed(()=>supported&&!!camera.value&&armed.value&&!saving.value)
let generation=0, disposed=false
let recorder:MediaRecorder|null=null
watch(ready,v=>emit('record-ready',v),{immediate:true})
watch(saving,v=>emit('record-busy',v),{immediate:true})
watch([camera,preview],([stream,element])=>{if(element)element.srcObject=stream})
async function enableCamera(){
  if(enablePending.value||camera.value||props.active)return
  if(!navigator.mediaDevices?.getUserMedia){notice.value='Camera requires HTTPS and a supported browser.';return}
  const id=++generation
  enablePending.value=true;notice.value=''
  try{
    const stream=await navigator.mediaDevices.getUserMedia({video:{width:{ideal:1280},height:{ideal:720},facingMode:'user'},audio:false})
    if(id!==generation||disposed){stream.getTracks().forEach(t=>t.stop());return}
    camera.value=stream
    if(props.autoArm)armed.value=true
    stream.getVideoTracks().forEach(t=>t.addEventListener('ended',()=>{if(camera.value===stream){disableCamera();notice.value='Camera disconnected. Any recorded portion will be saved.'}},{once:true}))
  }catch(e){
    if(id===generation)notice.value=(e as Error).name==='NotAllowedError'?'Camera permission was denied. You can still practice without video.':'Camera unavailable. Check your device and browser permissions.'
  }finally{if(id===generation)enablePending.value=false}
}
function stopRecording(){
  if(recorder&&recorder.state!=='inactive'){
    recording.value=false;saving.value=true
    try{recorder.stop()}catch{saving.value=false;notice.value='Could not stop the recording.'}
  }
}
function disableCamera(){
  generation++;enablePending.value=false;armed.value=false
  stopRecording()
  camera.value?.getTracks().forEach(t=>t.stop());camera.value=null
}
function startRecording(audio:MediaStream){
  if(!ready.value||!camera.value||!supported||recorder)return
  const tracks=[...camera.value.getVideoTracks(),...audio.getAudioTracks()]
  if(!tracks.some(t=>t.kind==='video'&&t.readyState==='live')||!tracks.some(t=>t.kind==='audio'&&t.readyState==='live')){notice.value='Video and microphone must both be available to record.';return}
  const date=new Date().toISOString(), title=props.title, id=crypto.randomUUID()
  const chunks:Blob[]=[];let bytes=0;const started=performance.now()
  try{
    const mimeType=chooseRecordingFormat(f=>MediaRecorder.isTypeSupported(f),props.preferMp4)
    const current=new MediaRecorder(new MediaStream(tracks),{...(mimeType?{mimeType}:{}),videoBitsPerSecond:1200000})
    recorder=current
    let stoppedAt=started
    current.ondataavailable=e=>{
      if(e.data.size){chunks.push(e.data);bytes+=e.data.size}
      if(bytes>=150*1024*1024&&current.state!=='inactive'){notice.value='Recording reached the 150 MB limit. Practice can continue.';stopRecording()}
    }
    current.onerror=()=>{notice.value='Recording stopped unexpectedly. Any available video will be saved.';stopRecording()}
    current.onstop=async()=>{
      stoppedAt=performance.now()
      recorder=null;recording.value=false;saving.value=true
      const blob=new Blob(chunks,{type:current.mimeType||chunks[0]?.type||'video/webm'})
      if(blob.size){
        const clip={id,date,title,durationMs:Math.max(0,stoppedAt-started),blob}
        try{await storeRecording(clip);if(!disposed){clips.value=[clip,...clips.value.filter(c=>c.id!==id)];notice.value='Video saved on this device. Download it to send to friends.';try{clips.value=await loadRecordings()}catch{/* The new clip is already saved. */}}}
        catch{if(!disposed){unsaved.value=[clip,...unsaved.value];notice.value='Storage is unavailable or full. Download this video before leaving the page.'}}
        if(!disposed)showRecordings.value=true
      }else if(!disposed)notice.value='No video was captured.'
      saving.value=false
    }
    current.start(1000);recording.value=true;notice.value=''
  }catch{recorder=null;recording.value=false;saving.value=false;notice.value='Could not start video recording. You can still practice normally.'}
}
const allClips=computed(()=>[...unsaved.value,...clips.value])
async function openRecordings(){
  showRecordings.value=!showRecordings.value
  if(showRecordings.value)try{clips.value=await loadRecordings()}catch{notice.value='Saved recordings could not be loaded.'}
}
function review(clip:PracticeClip){
  if(props.active)return
  if(replayUrl.value)URL.revokeObjectURL(replayUrl.value)
  selected.value=clip.id;replayUrl.value=URL.createObjectURL(clip.blob)
}
function canShare(clip:PracticeClip){
  if(!navigator.share||!navigator.canShare)return false
  try{return navigator.canShare({files:[new File([clip.blob],recordingFilename(clip),{type:clip.blob.type.split(';')[0]})]})}catch{return false}
}
async function share(clip:PracticeClip){
  try{const file=new File([clip.blob],recordingFilename(clip),{type:clip.blob.type.split(';')[0]});await navigator.share({files:[file],title:clip.title})}
  catch(e){if((e as Error).name!=='AbortError')notice.value='Could not share the video. Download it and send the file instead.'}
}
function download(clip:PracticeClip){
  const url=URL.createObjectURL(clip.blob);const link=document.createElement('a')
  link.href=url;link.download=recordingFilename(clip);link.click()
  setTimeout(()=>URL.revokeObjectURL(url),30000)
}
async function remove(clip:PracticeClip){
  if(!window.confirm('Delete this video from this device? Download it first if you want to keep a copy.'))return
  try{
    if(unsaved.value.some(c=>c.id===clip.id))unsaved.value=unsaved.value.filter(c=>c.id!==clip.id)
    else{await deleteRecording(clip.id);clips.value=clips.value.filter(c=>c.id!==clip.id)}
    if(selected.value===clip.id){URL.revokeObjectURL(replayUrl.value);replayUrl.value='';selected.value=''}
  }catch{notice.value='Could not delete the recording.'}
}
function handlePageHide(){disableCamera()}
onMounted(()=>window.addEventListener('pagehide',handlePageHide))
onBeforeUnmount(()=>{disposed=true;window.removeEventListener('pagehide',handlePageHide);disableCamera();if(replayUrl.value)URL.revokeObjectURL(replayUrl.value)})
defineExpose({startRecording,stopRecording})
</script>
<template>
  <section class="camera-panel" aria-label="Practice camera">
    <div class="camera-header">
      <div><h3>Practice camera</h3><small v-if="recording" class="rec" role="status">● Recording video and audio</small><small v-else>{{ saving?'Saving video…':camera?'Camera on · preview is muted':'Camera off' }}</small></div>
      <button v-if="camera||enablePending" type="button" @click="disableCamera">{{ enablePending?'Cancel camera':'Turn camera off' }}</button>
      <button v-else type="button" :disabled="active||saving" @click="enableCamera">Enable camera</button>
    </div>
    <div v-if="camera" class="preview-wrap"><video ref="preview" autoplay muted playsinline aria-label="Live camera preview"></video><span v-if="recording" class="rec-overlay">● REC</span></div>
    <label v-if="camera&&supported" class="arm"><input v-model="armed" type="checkbox" :disabled="active||saving"/> Record video and flute audio when practice starts</label>
    <p v-if="camera&&!supported" class="camera-note">This browser supports preview but not recording.</p>
    <p v-if="camera" class="camera-note">Recording stops when practice ends or you turn the camera off. Video stays on this device. Stop practice before closing the page; download important recordings. Each clip is limited to about 150 MB.</p>
    <p v-if="notice" role="status" class="camera-note">{{ notice }}</p>
    <button type="button" class="recordings-toggle" @click="openRecordings">{{ showRecordings?'Hide videos':'Show saved videos' }}</button>
    <div v-if="showRecordings" class="clips">
      <p v-if="!allClips.length" class="camera-note">No recordings yet.</p>
      <video v-if="replayUrl&&!active" :src="replayUrl" controls playsinline aria-label="Saved practice video" :key="selected"></video>
      <div class="clip" v-for="clip in allClips" :key="clip.id">
        <div><strong>{{ clip.title }}</strong><small>{{ new Date(clip.date).toLocaleString() }} · {{ (clip.durationMs/1000).toFixed(0) }} s · {{ (clip.blob.size/1024/1024).toFixed(1) }} MB<span v-if="unsaved.some(c=>c.id===clip.id)"> · Not saved</span></small></div>
        <div class="clip-actions"><button @click="review(clip)" :disabled="active">Play</button><button @click="download(clip)">Download video</button><button v-if="canShare(clip)" @click="share(clip)">Share</button><button @click="remove(clip)" :disabled="active">Delete</button></div>
      </div>
    </div>
  </section>
</template>
<style scoped>
.camera-panel{border:1px solid var(--line);border-radius:9px;margin-top:12px;padding:12px;background:#f8faf9;display:grid;gap:9px;min-width:0}.camera-header{display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap}.camera-header h3{font-size:15px;margin:0 0 2px}.camera-panel small{font-size:12px;color:var(--muted)}.camera-panel button{border:1px solid #b9d0c7;color:var(--teal);background:#fff;border-radius:6px;padding:7px 10px;font-weight:650;font-size:12px}.camera-panel button:disabled{opacity:.55;cursor:not-allowed}.preview-wrap{position:relative;max-width:560px;width:100%;margin:auto}.preview-wrap video{transform:scaleX(-1)}.camera-panel video{display:block;width:100%;max-height:315px;background:#222;border-radius:8px;object-fit:contain;aspect-ratio:16/9}.rec{color:#ac2828!important;font-weight:700}.rec-overlay{position:absolute;top:10px;left:10px;background:#b52d34;color:white;border-radius:5px;padding:5px 8px;font-weight:650;font-size:12px}.arm{display:flex;align-items:center;gap:8px;font-size:13px;font-weight:600}.arm input{accent-color:var(--teal)}.camera-note{font-size:12px;color:var(--muted);margin:0}.recordings-toggle{justify-self:start}.clips{display:grid;gap:7px}.clip{display:flex;align-items:center;justify-content:space-between;gap:9px;flex-wrap:wrap;background:white;border:1px solid var(--line);padding:9px;border-radius:6px}.clip strong,.clip small{display:block;font-size:12px}.clip-actions{display:flex;gap:6px;flex-wrap:wrap}
</style>
