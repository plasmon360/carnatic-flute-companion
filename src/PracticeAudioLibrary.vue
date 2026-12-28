<script setup lang="ts">
import { computed, onMounted, onBeforeUnmount, ref, shallowRef, watch } from 'vue'
import { listAudioSessions,removeAudioSession,type AudioSession } from './audioSessions'
import OrnamentResultPanel from './OrnamentResultPanel.vue'
import RhythmResultPanel from './RhythmResultPanel.vue'
import RecordingReview from './RecordingReview.vue'
const props=defineProps<{scope:string;revision:number;active:boolean}>()
const items=shallowRef<AudioSession[]>([]),selected=ref(''),error=ref('')
const current=computed(()=>items.value.find(i=>i.id===selected.value))
let generation=0
async function refresh(){const id=++generation;try{const list=await listAudioSessions(props.scope);if(id!==generation)return;items.value=list;selected.value=list[0]?.id??'';error.value=''}catch{if(id===generation)error.value='Could not read local recordings.'}}
onMounted(refresh);watch([()=>props.scope,()=>props.revision],refresh);onBeforeUnmount(()=>{generation++})
async function remove(){if(!current.value||!window.confirm('Delete this recording from this browser?'))return;try{await removeAudioSession(current.value.id);await refresh()}catch{error.value='Could not delete recording.'}}
</script>
<template>
  <section class="record-library">
    <h2>Practice audio recordings</h2>
    <p v-if="error" role="alert">{{ error }}</p>
    <p v-if="!items.length&&!error">Your recordings will appear here after practice.</p>
    <template v-if="items.length">
      <label>Saved recording<select v-model="selected" :disabled="active"><option v-for="item in items" :key="item.id" :value="item.id">{{ new Date(item.date).toLocaleString() }} · {{ item.title }} · {{ item.duration.toFixed(1) }} s</option></select></label>
      <OrnamentResultPanel v-if="current?.ornament&&!active" :result="current.ornament" :history="items"/>
      <RhythmResultPanel v-if="current?.rhythm&&!active" :result="current.rhythm"/>
      <RecordingReview v-if="current&&!active" :key="current.id" :audio="current.audio" :targets="current.targets" :tolerance="current.tolerance" :title="current.title"/>
      <button v-if="current&&!active" type="button" @click="remove">Delete this recording</button>
    </template>
    <p>Audio stays in this browser. Download files you want to keep.</p>
  </section>
</template>
<style scoped>.record-library{display:grid;gap:10px;min-width:0;padding:14px;border:1px solid var(--line);border-radius:9px;background:white}.record-library h2{font-size:17px;margin:0;color:#243c38}.record-library p,.record-library label{font-size:13px;color:var(--muted);margin:0}.record-library label{display:grid;gap:5px}.record-library select{max-width:100%;padding:8px;border:1px solid var(--line);border-radius:6px;background:white;font:inherit;color:#243c38}.record-library button{justify-self:start;background:white;color:#a04b36;border:1px solid var(--line);border-radius:6px;padding:7px 10px;font:inherit;font-size:12px}</style>