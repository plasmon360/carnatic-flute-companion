<script setup lang="ts">
import { computed, inject, onBeforeUnmount, watch } from 'vue'
import { toneKey, type Pitch } from './tonePlayer'

const props = defineProps<{ pitch: Pitch; compact?: boolean; disabled?: boolean; listenLabel?: string }>()
const player = inject(toneKey)
if (!player) throw new Error('ToneButton requires a tone player')
const button = Symbol('tone-button')
const playing = computed(() => player.playing.value === button)
const stopIfActive = () => { if (playing.value) player.stop() }
onBeforeUnmount(stopIfActive)
watch([() => props.pitch.frequency, () => props.disabled], stopIfActive)
const label = computed(() => (playing.value ? 'Stop ' : 'Listen to ') + props.pitch.name)
</script>

<template>
  <button type="button" class="tone-button" :class="{ compact, active: playing }"
    :aria-label="label" :title="label" :aria-pressed="playing" :disabled="disabled" @click="player.toggle(pitch, button)">
    <span aria-hidden="true">{{ playing ? '■' : '▶' }}</span>
    <span v-if="!compact">{{ playing ? 'Stop' : listenLabel ?? 'Listen' }}</span>
  </button>
</template>

<style scoped>
.tone-button {
  display: inline-flex; align-items: center; justify-content: center; gap: 6px;
  border: 1px solid #bcd8d0; border-radius: 6px; padding: 5px 9px;
  background: white; color: var(--teal); font: inherit; font-size: 12px;
  font-weight: 650; cursor: pointer; white-space: nowrap; line-height: 1.2;
  vertical-align: middle; justify-self: center; min-height: 32px;
}
.tone-button span:first-child { font-size: 11px; }
.tone-button.compact { min-width: 30px; padding: 5px 7px; margin-left: 3px; }
.tone-button:disabled { opacity: .55; cursor: not-allowed; }
.tone-button:hover { background: var(--pale); }
.tone-button.active { background: var(--teal); border-color: var(--teal); color: white; }
</style>
