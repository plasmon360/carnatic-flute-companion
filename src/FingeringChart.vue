<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import ToneButton from './ToneButton.vue'
import { describeFingering, fingeringCards, ragas, type RagaId } from './fingeringChart'
import { myFlute } from './fluteAcoustics'
import { noteAt } from './swaras'

const emit = defineEmits<{ change: [] }>()
const raga = ref<RagaId>('all')
const includeUpperSa = ref(false)
const cards = computed(() => fingeringCards(raga.value, includeUpperSa.value))
const sa = noteAt(myFlute.tonic, myFlute.octave, 0)
watch([raga, includeUpperSa], () => emit('change'))
</script>

<template>
  <section class="chart-section">
    <div class="chart-controls">
      <div class="scale-control">
        <label for="raga-choice">Practice scale</label>
        <select id="raga-choice" v-model="raga">
          <option v-for="item in ragas" :key="item.id" :value="item.id">{{ item.name }}</option>
        </select>
      </div>
      <div class="sa-reference"><span>My flute · middle Sa</span><strong>{{ sa.name }} <span>· {{ sa.frequency.toFixed(2) }} Hz</span></strong></div>
      <label class="upper-toggle"><input v-model="includeUpperSa" type="checkbox" /> Include upper Sa (F6)</label>
    </div>
    <div class="chart-guide">
      <div class="legend">
        <span><i class="legend-hole closed"></i> Closed</span>
        <span><i class="legend-hole partial"></i> Partly covered</span>
        <span><i class="legend-hole"></i> Open</span>
      </div>
      <span class="count" aria-live="polite">{{ cards.length }} notes</span>
    </div>
    <p class="fine chart-instructions">Holes 1–8 are counted from the mouth hole. The reference patterns below suit a typical eight-hole venu; adjust partial closures and airflow to match your actual flute. Use <a href="#pitch-detector">Pitch detector</a> to check the note.</p>
    <div class="fingering-grid">
      <article v-for="card in cards" :key="card.offset" class="finger-card" :class="{ reported: card.reported }">
        <div class="note-heading">
          <div><h2>{{ card.symbols.join(' / ') }}</h2><span>{{ card.name }} · {{ card.frequency.toFixed(2) }} Hz</span></div>
          <ToneButton :pitch="card" />
        </div>
        <div class="finger-diagram" role="img" :aria-label="describeFingering(card.holes)">
          <div class="hole-labels" aria-hidden="true"><span>Blow</span><span v-for="hole in 8" :key="hole">{{ hole }}</span></div>
          <div class="flute-track" aria-hidden="true">
            <span class="mouth-hole"></span>
            <span v-for="(state, index) in card.holes" :key="index" class="finger-hole" :class="state"></span>
          </div>
        </div>
        <p class="finger-instruction">{{ describeFingering(card.holes) }}</p>
        <div class="card-footer">
          <span class="air-label">{{ card.air === 'Normal' ? 'Normal airflow' : 'Try faster airflow' }}</span>
          <span v-if="card.reported" class="reported-label">Reported fingering</span>
          <span v-else class="verify-label">Verify on my flute</span>
        </div>
      </article>
    </div>
    <details class="fingering-sources">
      <summary>About these reference fingerings</summary>
      <p>Half-hole symbols are approximate and do not specify an exact amount of coverage. For Ma and the following notes, the flute may use a higher acoustic resonance; if you hear a lower octave, adjust the angle and speed of your air stream gently rather than blowing forcefully. The Carnatic swara register remains relative to F5 Sa.</p>
      <p>Only Sa and R₂ use fingerings you reported. Other patterns are teaching references to try and confirm. Hole count is assumed to be eight; individual flutes and schools differ, especially Ma and upper notes.</p>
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
.chart-guide{display:flex;gap:10px;align-items:center;justify-content:space-between;margin:18px 0 8px;flex-wrap:wrap}
.chart-guide .legend{margin:0}.count{font-size:12px;color:var(--muted)}
.chart-instructions{margin:0 0 17px}
.fingering-grid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:12px}
.finger-card{border:1px solid var(--line);border-radius:10px;background:white;padding:15px;min-width:0;display:flex;flex-direction:column;gap:12px}
.finger-card.reported{border-color:#bdcfc7}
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
</style>
