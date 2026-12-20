<script setup lang="ts">
import {computed} from 'vue'
import {attemptNotes,summarizeAttempt,targets,type PracticeAttempt} from './guidedPractice'
const props=defineProps<{attempt:PracticeAttempt}>()
const notes=computed(()=>attemptNotes(props.attempt))
const summary=computed(()=>summarizeAttempt(props.attempt))
const pitches=computed(()=>targets(props.attempt.raga,props.attempt.exercise))
</script>
<template>
  <details v-if="summary" class="attempt-feedback">
    <summary>Accuracy {{ summary.accuracy }}%</summary>
    <p>Intonation {{ summary.intonation }}% · Stability {{ summary.stability }}%</p>
    <div v-for="(n,i) in notes" :key="i" class="attempt-note">
      <strong>{{ i+1 }}. {{ pitches[i]?.symbols[0] }} · {{ pitches[i]?.name }}</strong>
      <span>Accuracy {{ n.accuracy }}% · Intonation {{ n.intonation }}% · Stability {{ n.stability }}%</span>
      <span>Pitch error {{ n.meanError }}¢ · Held {{ (n.holdMs/1000).toFixed(1) }} s</span>
    </div>
    <small>Accepted notes only.</small>
  </details>
  <span v-else class="no-feedback">{{ attempt.completedNotes ? 'Details not recorded in older log' : 'No accepted notes yet' }}</span>
</template>
<style scoped>
.attempt-feedback{min-width:125px}.attempt-feedback summary{color:var(--teal);cursor:pointer;font-weight:650}.attempt-feedback p{font-size:12px;margin:6px 0}.attempt-note{display:grid;gap:2px;border-top:1px solid var(--line);padding:5px 0;font-size:11px}.attempt-note span,.no-feedback,small{color:var(--muted)}
</style>
