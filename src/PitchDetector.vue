<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { describePitch } from './pitchDetector'
import { useMicrophonePitch } from './useMicrophonePitch'
import { noteAt, pitchNames } from './swaras'

const props = defineProps<{ tonic: number; octave: number }>()
const emit = defineEmits<{ 'update:tonic': [number]; 'update:octave': [number]; start: [] }>()
const { state, frequency, message, diagnostics, start, stop } = useMicrophonePitch(() => emit('start'), true)
const copied = ref(false)
watch(state, value => { if (value === 'requesting') copied.value = false })
const target = computed(() => noteAt(props.tonic, props.octave, 0))
const result = computed(() => frequency.value === null ? null : describePitch(frequency.value, props.tonic, props.octave))
const tuning = computed(() => result.value === null ? 'Waiting for sound' : Math.abs(result.value.cents) <= 5 ? 'In tune' : result.value.cents < 0 ? 'A little flat' : 'A little sharp')
async function copyDiagnostics() {
  try {
    await navigator.clipboard.writeText(diagnostics.value)
    copied.value = true
  } catch {
    copied.value = false
  }
}
function changeTonic(event: Event) { emit('update:tonic', Number((event.target as HTMLSelectElement).value)) }
function changeOctave(event: Event) { emit('update:octave', Number((event.target as HTMLSelectElement).value)) }
</script>

<template>
  <section class="tuner-panel" aria-label="Live microphone pitch detector">
    <div class="tuner-toolbar">
      <div class="tuner-settings">
        <label>Sa <select :value="tonic" @change="changeTonic" aria-label="Tuner Sa"><option v-for="(name, index) in pitchNames" :key="name" :value="index">{{ name }}</option></select></label>
        <label>Octave <select :value="octave" @change="changeOctave" aria-label="Tuner Sa octave"><option v-for="n in [3, 4, 5]" :key="n" :value="n">{{ n }}</option></select></label>
      </div>
      <button v-if="state === 'listening' || state === 'requesting'" type="button" class="mic-button mic-stop" @click="stop">■ {{ state === 'requesting' ? 'Cancel' : 'Stop microphone' }}</button>
      <button v-else type="button" class="mic-button" @click="start">Start microphone</button>
    </div>
    <div class="tuner-display">
      <div class="pitch-reading">
        <span class="reading-label">Detected note</span>
        <strong class="detected-note">{{ result?.nearest.name ?? '—' }}</strong>
        <span class="measured-frequency">{{ result ? result.frequency.toFixed(2) + ' Hz' : '— Hz' }}</span>
      </div>
      <div class="swara-reading">
        <span class="reading-label">Possible Carnatic swaras</span>
        <template v-if="result">
          <div class="swara-pills"><span v-for="swara in result.possibleSwaras" :key="swara.symbol" :title="swara.name">{{ swara.symbol }}</span></div>
          <span class="register">{{ result.registerName }} register · Sa = {{ target.name }}</span>
          <p v-if="result.possibleSwaras.length > 1" class="shared-explanation">Same pitch position; the raga determines the name.</p>
        </template>
        <template v-else><strong class="no-swara">—</strong><span class="register">Sa = {{ target.name }}</span></template>
      </div>
      <div class="tuning-reading">
        <div class="tuning-line"><span>{{ result ? tuning : 'Pitch accuracy' }}</span><strong v-if="result" :class="{ 'in-tune': Math.abs(result.cents) <= 5 }">{{ result.cents > 0 ? '+' : '' }}{{ result.cents.toFixed(1) }} cents</strong></div>
        <div class="tuning-meter" aria-hidden="true">
          <div class="tuning-center"></div>
          <div v-if="result" class="tuning-marker" :style="{ left: (50 + Math.max(-50, Math.min(50, result.cents))) + '%' }"></div>
        </div>
        <div class="meter-labels"><span>Flat −50</span><span>In tune 0</span><span>Sharp +50</span></div>
        <p v-if="result" class="target-reading">Nearest reference: {{ result.nearest.name }} · {{ result.nearest.frequency.toFixed(2) }} Hz</p>
      </div>
    </div>
    <p v-if="state === 'error'" class="tuner-error" role="alert">{{ message }}</p>
    <p v-else class="tuner-status" role="status">{{ state === 'requesting' ? 'Waiting for microphone permission…' : state === 'listening' ? (result ? 'Listening — hold the note steady.' : 'Listening — play one clear, sustained note.') : 'Click Start microphone, allow access, then play your flute.' }}</p>
    <p class="tuner-note">Cents measure small differences in pitch. Negative means flat (too low), positive means sharp (too high). The reference assumes A4 = 440 Hz and equal temperament. The detector works best on a single steady note (80–2500 Hz); noise, breath, and gamakas may cause unstable readings.</p>
    <details class="tuner-diagnostics">
      <summary>Pitch troubleshooting</summary>
      <p class="tuner-note">If the displayed octave is wrong, play a steady note for two seconds, then stop playing. Copy the last measured frequencies below to help troubleshoot. No recording is saved.</p>
      <pre v-if="diagnostics">{{ diagnostics }}</pre>
      <button v-if="diagnostics" type="button" class="mic-button mic-stop" @click="copyDiagnostics">{{ copied ? 'Copied' : 'Copy diagnostics' }}</button>
      <p v-else class="tuner-note">Start the microphone and play a note to see the measurements.</p>
    </details>
    <p class="tuner-note">Audio is processed on your device. It is not saved or uploaded. The microphone turns off when you leave this page.</p>
  </section>
</template>

<style scoped>
.tuner-panel{border:1px solid var(--line);border-radius:12px;background:white;padding:24px}
.tuner-toolbar{display:flex;justify-content:space-between;align-items:center;gap:14px;flex-wrap:wrap;margin-bottom:18px}
.tuner-settings{display:flex;gap:10px;align-items:end}
.tuner-settings label{display:grid;gap:6px;color:var(--muted);font-weight:650;font-size:12px}
.tuner-settings select{background:white;border:1px solid #cbd8d4;border-radius:6px;padding:8px 12px;min-width:80px;color:#21352e;font:inherit;font-size:14px}
.mic-button{background:var(--teal);color:white;border:1px solid var(--teal);border-radius:7px;padding:11px 15px;font:inherit;font-weight:650;font-size:14px;cursor:pointer}
.mic-stop{color:var(--teal);background:white}
.tuner-display{background:#f5f8f7;border:1px solid #e2ebe8;border-radius:9px;padding:20px;display:grid;grid-template-columns:1fr 1.5fr;gap:20px}
.pitch-reading,.swara-reading{display:flex;flex-direction:column;gap:8px;min-width:0}
.reading-label{font-size:12px;color:var(--muted);font-weight:650}
.detected-note{font-size:clamp(36px,6vw,56px);line-height:1;color:var(--teal);font-variant-numeric:tabular-nums}
.measured-frequency{color:#46615c;font-size:15px;font-variant-numeric:tabular-nums}
.swara-pills{display:flex;gap:8px;flex-wrap:wrap}
.swara-pills span{padding:6px 12px;font-weight:700;font-size:22px;background:#dcece7;color:#155e56;border-radius:6px}
.no-swara{font-size:32px;color:var(--teal)}
.register,.shared-explanation{font-size:12px;color:var(--muted);margin:0}
.tuning-reading{grid-column:1/-1;border-top:1px solid #dce6e2;padding-top:16px;display:flex;flex-direction:column;gap:12px}
.tuning-line,.meter-labels{display:flex;justify-content:space-between;gap:12px;align-items:center}
.tuning-line{font-size:14px;color:#435b57}.tuning-line strong{font-variant-numeric:tabular-nums}.in-tune{color:var(--teal)}
.tuning-meter{height:10px;border-radius:9px;background:linear-gradient(90deg,#e7d6be,#dfe9e2 45%,#b1dcc9 45%,#b1dcc9 55%,#dfe9e2 55%,#e7d6be);position:relative}
.tuning-center{position:absolute;left:50%;top:-4px;bottom:-4px;width:1px;background:#3a746a}
.tuning-marker{position:absolute;top:-5px;bottom:-5px;width:4px;border-radius:2px;background:#17473e;transform:translateX(-50%);transition:left .1s linear}
.meter-labels{font-size:11px;color:var(--muted);font-variant-numeric:tabular-nums}
.target-reading,.tuner-status,.tuner-note,.tuner-error{font-size:13px;line-height:1.6;margin:12px 0 0}
.target-reading{margin:0;color:var(--muted)}.tuner-status{font-weight:600;color:#3b5a54}.tuner-note{font-size:12px;color:var(--muted)}.tuner-error{color:#a52b23}
.tuner-diagnostics{border-top:1px solid var(--line);margin-top:18px;padding-top:14px}.tuner-diagnostics summary{font-size:13px;color:var(--teal);font-weight:650;cursor:pointer}.tuner-diagnostics pre{font-size:12px;line-height:1.6;white-space:pre-wrap;overflow-wrap:anywhere;background:#f5f8f7;padding:12px;border-radius:6px;color:#435b57}
@media(max-width:600px){.tuner-panel{padding:14px}.tuner-display{padding:14px;gap:14px;grid-template-columns:1fr 1.1fr}.swara-pills span{font-size:18px;padding:5px 9px}.tuner-toolbar{align-items:end}.mic-button{width:100%}}
</style>
