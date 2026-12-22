<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import ToneButton from './ToneButton.vue'
import { describeFingering, fingeringCards, matchFingeringPitch, practiceToleranceCents, instrumentRagas, type RagaId } from './fingeringChart'
import { scalePitch, sameScale, defaultScale, type FluteScale } from './fluteScale'
import { useMicrophonePitch } from './useMicrophonePitch'

const props=defineProps<{scale:FluteScale; bansuri?:boolean}>()
const emit = defineEmits<{ change: [] }>()
const raga = ref<RagaId>(props.bansuri?'bilawal':'all')
const includeUpperSa = ref(false)
const showDetails = ref(false)
const cards = computed(() => fingeringCards(raga.value, includeUpperSa.value,props.scale))
const sa = computed(()=>scalePitch(props.scale))
const upperSa=computed(()=>scalePitch(props.scale,12))
watch([raga, includeUpperSa], () => emit('change'))
const { state, frequency, message, start, stop } = useMicrophonePitch(() => emit('change'))
const micActive = computed(() => state.value === 'listening' || state.value === 'requesting')
const reading = computed(() => matchFingeringPitch(frequency.value, raga.value, includeUpperSa.value,props.scale))
const activeOffset = computed(() => reading.value?.card?.offset ?? null)
const centsLabel = computed(() => reading.value ? (reading.value.cents > 0 ? '+' : '') + reading.value.cents.toFixed(1) + ' cents' : '')
const markerLeft = computed(() => 50 + Math.max(-50, Math.min(50, reading.value?.cents ?? 0)))
const feedback = computed(() => {
  if (state.value === 'error') return message.value
  if (state.value === 'requesting') return 'Waiting for microphone permission…'
  if (state.value !== 'listening') return 'Start the microphone, then play a steady note.'
  if (!reading.value) return 'Play one steady note. Reference sounds paused.'
  if (reading.value.status === 'outside-scale') return 'This note is outside the selected raga.'
  if (reading.value.status === 'outside-register') return 'This note is outside the chart’s octave.'
  if (reading.value.status === 'upper-hidden') return 'Upper Sa detected. Turn on Include upper Sa to highlight its card.'
  return 'Matching fingering highlighted.'
})
</script>

<template>
  <section class="chart-section" :class="{ expanded: showDetails }">
    <div class="chart-controls">
      <div class="scale-control">
        <label for="raga-choice">Practice scale</label>
        <select id="raga-choice" v-model="raga">
          <option v-for="item in instrumentRagas(!!bansuri)" :key="item.id" :value="item.id">{{ item.name }}</option>
        </select>
      </div>
      <div class="sa-reference"><span>My flute · middle Sa</span><strong>{{ sa.name }} <span>· {{ sa.frequency.toFixed(2) }} Hz</span></strong></div>
      <label class="upper-toggle"><input v-model="includeUpperSa" type="checkbox" /> Upper Sa ({{ upperSa.name }})</label>
      <label class="upper-toggle"><input v-model="showDetails" type="checkbox" /> Show details</label>
    </div>
    <div class="live-practice" :class="{ 'live-active': state === 'listening' }">
      <div class="live-heading">
        <div class="live-title"><span class="mic-dot" :class="{ listening: state === 'listening' }"></span><strong>Live pitch</strong><span v-if="state === 'listening'" class="listening-label">Listening</span></div>
        <button v-if="micActive" type="button" class="practice-mic mic-stop" @click="stop">{{ state === 'requesting' ? 'Cancel' : 'Stop microphone' }}</button>
        <button v-else type="button" class="practice-mic" @click="start">Start microphone</button>
      </div>
      <div class="live-reading">
        <strong class="live-note">{{ reading?.nearest.name ?? '—' }}</strong>
        <div class="live-values"><span>{{ reading ? reading.frequency.toFixed(2) + ' Hz' : 'Waiting for sound' }}</span><span v-if="reading"> {{ reading.card?.symbols.join(' / ') ?? 'No matching visible card' }} · Target {{ reading.nearest.frequency.toFixed(2) }} Hz</span></div>
        <div v-if="reading" class="live-tuning" :class="{ 'good-tuning': reading.inTune }"><strong>{{ reading.tuning }}</strong><span>{{ centsLabel }}</span></div>
      </div>
      <p class="live-feedback" :class="{ 'live-error': state === 'error', 'live-warning': reading && reading.status !== 'matched' }" role="status">{{ feedback }}</p>

    </div>
    <div class="chart-guide">
      <div class="legend">
        <span><i class="legend-hole closed"></i> Closed</span>
        <span><i class="legend-hole partial"></i> Partly covered</span>
        <span><i class="legend-hole"></i> Open</span>
      </div>
      <span class="tolerance">±{{ practiceToleranceCents }} cents = in tune</span><span class="count" aria-live="polite">{{ cards.length }} notes</span>
    </div>
    <p v-if="showDetails" class="fine chart-instructions">Holes 1–{{ bansuri?6:8 }} are counted from the mouth hole. These are reference patterns to verify on your flute; adjust partial closures and airflow.</p>
    <div class="fingering-grid">
      <article v-for="card in cards" :key="card.offset" class="finger-card" :class="{ reported: card.reported, detected: activeOffset === card.offset, accurate: activeOffset === card.offset && reading?.inTune, offpitch: activeOffset === card.offset && !reading?.inTune }">
        <div class="note-heading">
          <div><h2>{{ card.symbols.join(' / ') }}</h2><span>{{ card.name }} · {{ card.frequency.toFixed(2) }} Hz</span></div>
          <ToneButton :pitch="card" :compact="!showDetails" :disabled="micActive" />
        </div>
        <div class="finger-diagram" role="img" :aria-label="describeFingering(card.holes)">
          <div class="hole-labels" :style="{gridTemplateColumns: 'repeat('+(card.holes.length+1)+',minmax(0,1fr))'}" aria-hidden="true"><span>Blow</span><span v-for="hole in card.holes.length" :key="hole">{{ hole }}</span></div>
          <div class="flute-track" :style="{gridTemplateColumns: 'repeat('+(card.holes.length+1)+',minmax(0,1fr))'}" aria-hidden="true">
            <span class="mouth-hole"></span>
            <span v-for="(state, index) in card.holes" :key="index" class="finger-hole" :class="state"></span>
          </div>
        </div>
        <p v-if="showDetails" class="finger-instruction">{{ describeFingering(card.holes) }}</p>
        <div class="card-meter">
          <div class="meter-readout"><span v-if="activeOffset === card.offset" class="card-tuning">{{ reading?.tuning }}</span><span v-else>{{ card.air === 'Normal' ? 'Normal air' : 'Faster air' }}</span><strong v-if="activeOffset === card.offset">{{ centsLabel }}</strong><span v-else>—</span></div>
          <div class="meter-track" aria-hidden="true"><span class="meter-zero"></span><span v-if="activeOffset === card.offset" class="meter-needle" :style="{left: markerLeft + '%'}"></span></div>
          <div class="meter-labels"><span>Flat</span><span>0</span><span>Sharp</span></div>
        </div>
        <div v-if="showDetails" class="card-footer">
          <span class="air-label">{{ card.air === 'Normal' ? 'Normal airflow' : 'Try faster airflow' }}</span>
          <span v-if="card.reported" class="reported-label">Reported fingering</span>
          <span v-else class="verify-label">Verify on my flute</span>
        </div>
      </article>
    </div>
    <details v-if="bansuri" class="fingering-sources"><summary>About bansuri reference fingerings</summary><p>Count six main finger holes from the blowing hole. Leave any optional seventh tuning hole open for these reference patterns. Half-hole coverage varies by flute. Pa and higher notes use a higher acoustic resonance: focus on a narrow, faster air stream, not force. <a href="https://www.anubodh.com/fingering-charts.php" target="_blank" rel="noopener noreferrer">Anubodh fingering charts</a>.</p></details>
    <details v-else class="fingering-sources">
      <summary>About these reference fingerings</summary>
      <p>Half-hole symbols are approximate and do not specify an exact amount of coverage. For Ma and the following notes, the flute may use a higher acoustic resonance; if you hear a lower octave, adjust the angle and speed of your air stream gently rather than blowing forcefully. The Carnatic swara register remains relative to {{ sa.name }} Sa.</p>
      <p><template v-if="sameScale(scale,defaultScale)">Only Sa and R₂ use fingerings you reported for F5. Other patterns are teaching references to try and confirm.</template><template v-else>All fingerings for this scale are teaching references to try and confirm on your flute.</template> Hole count is assumed to be eight; individual flutes and schools differ, especially Ma and upper notes.</p>
      <ul><li><a href="https://aadishabdam.blogspot.com/2017/01/lecture-2-playing-techniques.html" target="_blank" rel="noopener noreferrer">Aadishabdam — Carnatic flute playing techniques</a></li><li><a href="https://breathemusicacademy.com/wp-content/uploads/2024/03/Getting-started-on-Carnatic-Flute-Blowing-and-basic-exercises.pdf#page=12" target="_blank" rel="noopener noreferrer">Breathe Music Academy — introductory fingering chart</a></li><li><a href="https://www.urbanpro.com/indian-instrumental-music/flute-lessons" target="_blank" rel="noopener noreferrer">T. S. Narayana Swamy — note and register guidance</a></li><li><a href="https://jeevanam.org/ragaas/index.php" target="_blank" rel="noopener noreferrer">Melakarta scales — raga note sequences</a></li></ul>
    </details>
  </section>
</template>

<style scoped>
.chart-controls{display:flex;flex-wrap:wrap;align-items:center;gap:14px 24px;border:1px solid var(--line);border-radius:10px;padding:16px 18px;background:#f8faf9}
.scale-control{display:grid;gap:6px;flex:1 1 220px;max-width:360px}
.scale-control label,.sa-reference>span{font-size:12px;font-weight:650;color:var(--muted)}
.scale-control select{border:1px solid #c9d9d4;border-radius:7px;background:white;padding:10px 12px;color:#253f3b;width:100%;min-width:0;font-size:14px}
.sa-reference{display:grid;gap:6px;flex:1 1 145px}
.sa-reference strong{font-size:17px;color:var(--teal)}
.sa-reference strong span{font-size:12px;color:var(--muted);font-weight:500}
.upper-toggle{display:flex;align-items:center;gap:8px;font-size:13px;color:#46595c}
.upper-toggle input{accent-color:var(--teal);width:16px;height:16px}
.live-practice{margin-top:14px;border:1px solid #d7e3df;border-radius:10px;padding:15px 18px;background:#f6faf8}
.live-heading,.live-title,.live-reading,.live-tuning,.meter-readout,.meter-labels{display:flex;align-items:center;gap:8px}
.live-heading{justify-content:space-between;flex-wrap:wrap}
.live-title{font-size:14px;color:#294c45}
.mic-dot{width:9px;height:9px;border-radius:50%;background:#a5b0ad}
.mic-dot.listening{background:#207b5e;box-shadow:0 0 0 3px #dbefe3}
.listening-label{font-size:12px;color:var(--teal)}
.practice-mic{background:var(--teal);border:1px solid var(--teal);color:white;border-radius:6px;padding:9px 14px;font-weight:650;font-size:13px}
.practice-mic.mic-stop{background:white;color:var(--teal)}
.live-reading{margin:10px 0 6px;gap:16px;flex-wrap:wrap}
.live-note{font-size:38px;line-height:1;color:var(--teal);min-width:70px;font-variant-numeric:tabular-nums}
.live-values,.live-tuning{display:flex;flex-direction:column;align-items:flex-start;gap:4px;font-size:13px;color:#425b55}
.live-values span:first-child{font-weight:650;font-size:15px;font-variant-numeric:tabular-nums}
.live-tuning{margin-left:auto;color:#94621e}.live-tuning.good-tuning{color:#14685e}.live-tuning strong{font-size:15px}
.live-feedback{font-size:12px;color:#4f6b64;margin:7px 0 0}.live-feedback.live-warning{color:#895d24}.live-feedback.live-error{color:#a52b23}
.live-hint{font-size:11px;color:var(--muted);margin:3px 0 0}
.finger-card.detected{border-color:#bd8b45;background:#fffaf0;box-shadow:inset 0 0 0 1px #bd8b45}
.finger-card.detected.accurate{border-color:#28846c;background:#eef8f3;box-shadow:inset 0 0 0 1px #28846c}
.card-meter{display:grid;gap:6px;margin-top:1px}
.meter-readout,.meter-labels{justify-content:space-between;font-size:10px;color:var(--muted);font-variant-numeric:tabular-nums}
.meter-readout strong{font-size:10px;white-space:nowrap}.meter-readout .card-tuning{font-weight:650}
.detected .meter-readout{color:#916224}.detected.accurate .meter-readout{color:#14685e}
.meter-track{height:8px;border-radius:6px;background:linear-gradient(90deg,#e7ded0 0%,#e7ded0 35%,#b6ddc9 35%,#b6ddc9 65%,#e7ded0 65%,#e7ded0 100%);position:relative}
.meter-zero{position:absolute;left:50%;top:-2px;bottom:-2px;width:1px;background:#638679}
.meter-needle{position:absolute;top:-3px;bottom:-3px;width:4px;border-radius:2px;background:#a16a22;transform:translateX(-50%);transition:left .1s linear}
.accurate .meter-needle{background:#14685e}
.chart-guide{display:flex;gap:10px;align-items:center;justify-content:space-between;margin:18px 0 8px;flex-wrap:wrap}
.chart-guide .legend{margin:0}.count{font-size:12px;color:var(--muted)}
.chart-instructions{margin:0 0 17px}
.fingering-grid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:12px}
.finger-card{border:1px solid var(--line);border-radius:10px;background:white;padding:15px;min-width:0;display:flex;flex-direction:column;gap:12px}
.finger-card.reported:not(.detected){border-color:#bdcfc7}
.note-heading{display:flex;align-items:center;justify-content:space-between;gap:6px}
.note-heading h2{color:var(--teal);font-size:25px;margin:0 0 3px;letter-spacing:0}
.note-heading>div>span{font-variant-numeric:tabular-nums;font-size:12px;color:var(--muted)}
.hole-labels,.flute-track{display:grid;grid-template-columns:repeat(9,minmax(0,1fr));align-items:center;justify-items:center;column-gap:2px;padding-left:5px;padding-right:5px}
.hole-labels{font-size:9px;margin-bottom:5px;color:var(--muted)}
.flute-track{min-height:35px;border:1px solid #ae804a;border-radius:10px;background:linear-gradient(180deg,#e2bf86,#c09558 55%,#d8ad6b)}
.finger-hole,.mouth-hole{width:clamp(9px,1.2vw,14px);aspect-ratio:1;border:1px solid #6e5132;border-radius:50%;background:#fff4dd}
.mouth-hole{background:#58412d}
.finger-hole.closed{background:#30281f}
.finger-hole.partial{background:linear-gradient(90deg,#30281f 50%,#fff4dd 50%)}
.finger-instruction{font-size:12px;line-height:1.5;margin:0;flex:1}
.card-footer{display:flex;flex-wrap:wrap;justify-content:space-between;gap:5px;font-size:11px;align-items:center;border-top:1px solid #edf0ee;padding-top:9px}
.air-label{color:#46595c}.reported-label{color:var(--teal);font-weight:650}.verify-label{color:#6f695d}
.fingering-sources{margin-top:22px;color:var(--muted);font-size:13px}
.fingering-sources summary{color:var(--teal);cursor:pointer;font-weight:650;margin-bottom:10px}
.fingering-sources p,.fingering-sources li{font-size:13px;line-height:1.65}
@media(max-width:1120px){.fingering-grid{grid-template-columns:repeat(2,minmax(0,1fr))}.finger-hole,.mouth-hole{width:13px}}
@media(max-width:520px){.fingering-grid{grid-template-columns:1fr}.chart-controls{padding:13px;gap:12px}.scale-control{max-width:none}.finger-card{padding:14px}.finger-hole,.mouth-hole{width:15px}.hole-labels{font-size:11px}}

.chart-section { margin-bottom: 12px; }
.chart-controls { padding: 7px 10px; gap: 8px 16px; }
.scale-control { display: flex; align-items: center; flex: 1 1 225px; max-width: 340px; gap: 8px; }
.scale-control label { white-space: nowrap; }
.scale-control select { padding: 6px 8px; }
.sa-reference { display: flex; flex-wrap: wrap; align-items: center; flex: 1 1 135px; gap: 5px; }
.sa-reference strong { font-size: 14px; }
.sa-reference>span { font-size: 11px; }
.upper-toggle { font-size: 12px; gap: 5px; white-space: nowrap; }
.live-practice { display: grid; grid-template-columns: auto minmax(0,1fr) auto; align-items: center; column-gap: 12px; row-gap: 3px; margin-top: 8px; padding: 8px 12px; }
.live-heading { display: contents; }
.live-title { grid-column: 1; grid-row: 1; flex-wrap: wrap; gap: 5px; max-width: 115px; }
.live-heading .practice-mic { grid-column: 3; grid-row: 1; padding: 8px 12px; white-space: nowrap; }
.live-reading { grid-column: 2; grid-row: 1; margin: 0; gap: 10px; min-width: 0; }
.live-note { font-size: 28px; min-width: 43px; white-space: nowrap; }
.live-values { gap: 2px; font-size: 11px; }
.live-values span:first-child { font-size: 13px; }
.live-tuning { gap: 2px; font-size: 11px; }
.live-tuning strong { font-size: 13px; }
.live-feedback { grid-column: 1/-1; font-size: 11px; margin: 0; }
.chart-guide { margin: 8px 0; gap: 6px; }
.chart-guide .legend { gap: 12px; }
.tolerance { font-size: 11px; color: var(--muted); }
.count { margin-left: auto; }
.fingering-grid { grid-template-columns: repeat(4,minmax(0,1fr)); gap: 7px; }
.finger-card { padding: 8px 9px; gap: 5px; }
.note-heading h2 { font-size: 21px; line-height: 1.15; margin: 0 0 1px; }
.note-heading>div>span { font-size: 11px; white-space: nowrap; }
.hole-labels { font-size: 9px; margin-bottom: 2px; }
.flute-track { min-height: 27px; padding: 0 4px; }
.finger-hole,.mouth-hole { width: min(12px,100%); }
.card-meter { gap: 4px; margin: 0; }
.meter-track { height: 7px; }
.meter-readout,.meter-labels { font-size: 10px; line-height: 1.15; }
.fingering-sources { margin-top: 11px; }
.expanded .fingering-grid { grid-template-columns: repeat(3,minmax(0,1fr)); gap: 12px; }
.expanded .finger-card { padding: 15px; gap: 12px; }
.expanded .flute-track { min-height: 35px; }
.expanded .finger-hole,.expanded .mouth-hole { width: 13px; }
@media(min-width: 1000px) and (max-height: 740px) {
  .finger-card { padding: 6px 8px; gap: 4px; }
  .note-heading h2 { font-size: 19px; }
  .flute-track { min-height: 25px; }
  .meter-labels { display: none; }
  .expanded .meter-labels { display: flex; }
}
@media(max-width: 1000px) {
  .fingering-grid { grid-template-columns: repeat(3,minmax(0,1fr)); }
  .expanded .fingering-grid { grid-template-columns: repeat(2,minmax(0,1fr)); }
}
@media(max-width: 700px) {
  .fingering-grid { grid-template-columns: repeat(2,minmax(0,1fr)); }
  .live-practice { grid-template-columns: minmax(0,1fr) auto; }
  .live-title { grid-row: 1; grid-column: 1; max-width: none; }
  .live-heading .practice-mic { grid-row: 1; grid-column: 2; }
  .live-reading { grid-row: 2; grid-column: 1/-1; }
  .live-feedback { grid-row: 3; }
  .scale-control { max-width: none; }
  .scale-control select { min-width: 0; }
}
@media(max-width: 400px) {
  .expanded .fingering-grid { grid-template-columns: 1fr; }
  .note-heading h2 { font-size: 19px; }
  .note-heading>div>span { font-size: 10px; }
  .hole-labels { font-size: 8px; }
  .finger-card { padding: 7px; }
  .finger-hole,.mouth-hole { width: min(10px,100%); }
}
</style>
