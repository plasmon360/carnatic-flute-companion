<script setup lang="ts">
import { computed,ref } from 'vue'
import { degreeToken,parseCustomDegrees,type CustomExercise } from './customExercises'
import type { practiceCards } from './guidedPractice'
const props=defineProps<{cards:ReturnType<typeof practiceCards>;disabled:boolean}>()
const emit=defineEmits<{save:[CustomExercise]}>()
const name=ref(''),text=ref('')
const parsed=computed(()=>parseCustomDegrees(text.value))
const groups=computed(()=>['Lower','Middle','Upper'].map(register=>({register,cards:props.cards.filter(c=>c.register===register)})))
function add(degree:number){text.value=(text.value.trim()+' '+degreeToken(degree)).trim()}
function undo(){if(parsed.value.error){text.value=text.value.trim().split(/\s+/).slice(0,-1).join(' ');return}text.value=parsed.value.degrees.slice(0,-1).map(degreeToken).join(' ')}
function save(){
  if(parsed.value.error||!name.value.trim()||props.disabled)return
  emit('save',{id:`custom-${crypto.randomUUID()}`,name:name.value.trim(),degrees:[...parsed.value.degrees]})
}
</script>
<template>
  <details class="custom-builder">
    <summary>Create a custom exercise</summary>
    <fieldset :disabled="disabled">
      <label>Exercise name<input v-model="name" maxlength="60" placeholder="e.g. Sa–Ga transitions"></label>
      <div v-for="group in groups" :key="group.register" class="note-group"><strong>{{ group.register }} register</strong><div class="note-buttons"><button v-for="card in group.cards" :key="card.degree" type="button" :disabled="parsed.degrees.length>=64" @click="add(card.degree)"><strong>{{ card.symbols[0] }}</strong><small>{{ card.name }}</small></button></div></div>
      <label>Note sequence<textarea v-model="text" placeholder="Sa Re Ga Ma Ga Re Sa" rows="3"></textarea></label>
      <div class="builder-actions"><button type="button" class="secondary" :disabled="!text" @click="undo">Undo note</button><button type="button" class="secondary" :disabled="!text" @click="text=''">Clear</button><span>{{ parsed.degrees.length }} / 64 notes</span></div>
      <p>Use the buttons or type swaras. For example, Pa- is lower Pa and Sa' is upper Sa. Lower Pa and Upper Sa also work.</p>
      <div v-if="parsed.degrees.length" class="sequence-preview"><span v-for="(degree,i) in parsed.degrees" :key="i">{{ cards.find(c=>c.degree===degree)?.symbols[0] }}</span></div>
      <p v-if="text.trim()&&parsed.error" class="error" role="alert">{{ parsed.error }}</p>
      <button type="button" class="save" :disabled="!!parsed.error||!name.trim()" @click="save">Save &amp; practice</button>
    </fieldset>
  </details>
</template>
<style scoped>.custom-builder{border:1px solid var(--line);border-radius:9px;padding:14px;background:white}.custom-builder summary{cursor:pointer;font-size:15px;font-weight:650;color:var(--teal)}fieldset{display:grid;gap:12px;padding:0;border:0;margin:14px 0 0;min-width:0}label{display:grid;gap:5px;font-size:13px;color:var(--muted)}input,textarea{font:inherit;color:#243c38;background:white;border:1px solid var(--line);border-radius:6px;padding:9px;width:100%;box-sizing:border-box}.note-group{display:grid;gap:6px}.note-group>strong{font-size:12px;color:var(--muted)}.note-buttons{display:flex;flex-wrap:wrap;gap:6px}.note-buttons button{display:grid;gap:3px;min-width:62px;padding:7px 9px;color:var(--teal);background:#f5f8f7;border:1px solid var(--line);border-radius:6px;font:inherit}.note-buttons small{font-size:11px;color:var(--muted)}.builder-actions{display:flex;gap:8px;align-items:center;flex-wrap:wrap}.builder-actions span{font-size:12px;color:var(--muted)}button.secondary,button.save{font:inherit;font-size:13px;padding:8px 12px;border:1px solid var(--teal);border-radius:6px;color:var(--teal);background:white}button.save{justify-self:start;color:white;background:var(--teal)}button:disabled{opacity:.5;cursor:not-allowed}.sequence-preview{display:flex;flex-wrap:wrap;gap:5px}.sequence-preview span{padding:4px 7px;background:#e9f2ee;border-radius:5px;font-size:13px;color:var(--teal)}p{margin:0;font-size:12px;color:var(--muted)}.error{color:#a52b23}</style>