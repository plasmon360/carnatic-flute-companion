<script setup lang="ts">
import {computed} from 'vue'
import {scalePitch,type FluteScale} from './fluteScale'
import ToneButton from './ToneButton.vue'
import { cmPerInch, effectiveLengthCm, fluteComparison, fluteMeasurements, idealFrequency, myFlute, soundSpeed } from './fluteAcoustics'
import { noteAt } from './swaras'

const props=defineProps<{scale:FluteScale}>()
const selected=computed(()=>scalePitch(props.scale))
const selectedOctaves=computed(()=>[-12,0,12].map((offset,i)=>{const pitch=scalePitch(props.scale,offset);return {...pitch,length:effectiveLengthCm(pitch.frequency),register:['Lower','Middle','Upper'][i]}}))
const emit = defineEmits<{ useMySa: [] }>()
const sa = noteAt(myFlute.tonic, myFlute.octave, 0)
const openLength = myFlute.firstOpenHoleInches * cmPerInch
const totalLength = myFlute.lengthInches * cmPerInch
const acousticLength = effectiveLengthCm(sa.frequency)
const idealPitch = idealFrequency(openLength)
const comparisons = [
  { label: 'F4 — required acoustic length', length: fluteComparison[1].length, type: 'reference' },
  { label: 'F5 — required acoustic length', length: acousticLength, type: 'selected' },
  { label: 'My flute — total length', length: totalLength, type: 'physical' },
  { label: 'My flute — blowing hole to hole 3', length: openLength, type: 'physical' },
]
const scale = Math.max(...comparisons.map(row => row.length))
</script>

<template>
  <section class="panel flute-profile">
    <div class="profile-top">
      <div>
        <p class="profile-label">Selected flute Sa</p>
        <div class="profile-pitch"><strong>{{ selected.name }}</strong><ToneButton :pitch="selected" /></div>
        <p class="profile-frequency">{{ selected.frequency.toFixed(2) }} Hz · Sa (Madhya Sthayi)</p>
      </div>
      <div class="profile-action">
        <button v-if="selected.name !== sa.name" type="button" @click="emit('useMySa')">Use F5 as Sa</button>
        <span v-else class="selected-sa">F5 is your selected Sa</span>
        <a href="#pitch-detector">Open pitch detector →</a>
      </div>
    </div>
    <p><strong>Measured F5 flute (original example).</strong> The measurements below describe your original F5 instrument, not every selected scale.</p>
    <p>Two finger holes closed, starting from the blowing hole. The tuner has detected F5 with this fingering, and your measurements strongly suggest that F5 is the flute's natural Sa.</p>
    <div class="flute-sketch" role="img" aria-label="Schematic bamboo flute: blowing hole, holes one and two closed, hole three and subsequent holes open. Eight finger holes assumed.">
      <div class="hole-numbers" aria-hidden="true"><span>Blow</span><span v-for="n in 8" :key="n">{{ n }}</span></div>
      <div class="profile-flute" aria-hidden="true"><span class="blow-hole"></span><span v-for="n in 8" :key="n" class="hole" :class="{closed:n <= 2}"></span></div>
      <div class="dimension-row" aria-hidden="true"><div class="hole-distance">8 in / {{ openLength.toFixed(2) }} cm</div></div>
      <div class="whole-distance" aria-hidden="true">16.5 in / {{ totalLength.toFixed(2) }} cm (overall)</div>
    </div>
    <div class="legend"><span><i class="legend-hole closed"></i> Closed</span><span><i class="legend-hole"></i> Open</span></div>
    <p class="fine">Schematic only; hole spacing is not to scale and the drawing assumes eight finger holes. Hole 3 is the first open finger hole.</p>
    <dl class="measurements">
      <div v-for="m in fluteMeasurements" :key="m.label"><dt>{{ m.label }}</dt><dd>{{ m.inches }} in</dd><small>{{ m.cm.toFixed(2) }} cm</small></div>
    </dl>
  </section>

  <section class="panel">
    <h2>How the flute makes a pitch</h2>
    <p>When you blow across the mouth hole, the air inside the bamboo vibrates. A longer vibrating air column generally produces a lower note. Opening a finger hole gives the air a way out earlier, shortening the vibrating column and raising the pitch.</p>
    <div class="formula-grid">
      <div><span>Estimate frequency</span><strong>f = v / (2 × L)</strong><small>Frequency in Hz</small></div>
      <div><span>Estimate acoustic length</span><strong>L = v / (2 × f)</strong><small>Length in metres</small></div>
    </div>
    <dl class="variables"><div><dt>f</dt><dd>Frequency, in vibrations per second (Hz)</dd></div><div><dt>v</dt><dd>Speed of sound, approximately {{ soundSpeed }} m/s at 20°C</dd></div><div><dt>L</dt><dd>Effective acoustic length, not simply the physical length</dd></div></dl>
    <p class="fine">These are the fundamental-mode equations for an ideal open pipe. Real bamboo flutes have end corrections at the blowing hole and finger holes, and pitch also depends on hole size, wall thickness and blowing technique.</p>
  </section>

  <section class="panel">
    <h2>Is my flute F4 or F5?</h2>
    <p>Calculate how long the vibrating column would need to be for each pitch, and compare it with your physical measurements.</p>
    <div class="calculation">
      <span>F4 · {{ fluteComparison[1].frequency.toFixed(2) }} Hz <ToneButton :pitch="fluteComparison[1]" compact /></span>
      <b>L = 343 ÷ (2 × {{ fluteComparison[1].frequency.toFixed(2) }}) = {{ (fluteComparison[1].length / 100).toFixed(4) }} m = {{ fluteComparison[1].length.toFixed(2) }} cm</b>
      <span>F5 · {{ sa.frequency.toFixed(2) }} Hz <ToneButton :pitch="sa" compact /></span>
      <b>L = 343 ÷ (2 × {{ sa.frequency.toFixed(2) }}) = {{ (acousticLength / 100).toFixed(4) }} m = {{ acousticLength.toFixed(2) }} cm</b>
    </div>
    <div class="length-chart" aria-label="Comparison of acoustic length and measured physical dimensions">
      <div v-for="row in comparisons" :key="row.label" class="length-row">
        <div><span>{{ row.label }}</span><strong>{{ row.length.toFixed(2) }} cm</strong></div>
        <div class="length-track"><div :class="row.type" :style="{width: row.length / scale * 100 + '%'}"></div></div>
      </div>
    </div>
    <p class="concept"><b>F5 is the stronger match.</b> F4 would require a much longer effective air column, even longer than your flute's full physical length. F5's required length is much closer to the 20.32 cm from the blowing hole to hole 3. Geometry alone cannot prove pitch, but the tuner reading agrees with the F5 interpretation.</p>
  </section>

  <section class="panel">
    <h2>Why isn't the first open hole exactly at 24.55 cm?</h2>
    <p>Using the measured 8 inches as if this were an ideal open pipe gives a rough estimate:</p>
    <div class="calculation"><b>8 × 2.54 = {{ openLength.toFixed(2) }} cm = {{ (openLength / 100).toFixed(4) }} m</b><b>f = 343 ÷ (2 × {{ (openLength / 100).toFixed(4) }}) ≈ {{ idealPitch.toFixed(1) }} Hz</b></div>
    <p>The observed pitch is closer to {{ sa.frequency.toFixed(2) }} Hz. The implied effective acoustic length is {{ acousticLength.toFixed(2) }} cm, so:</p>
    <div class="calculation"><b>{{ acousticLength.toFixed(2) }} − {{ openLength.toFixed(2) }} = {{ (acousticLength - openLength).toFixed(2) }} cm</b><span>Difference between the inferred acoustic length and the measured hole distance</span></div>
    <p>The air does not stop vibrating exactly at an open hole. The opening, the air beyond it, the bore and the way you blow all affect resonance. This difference is inferred from the assumed F5 pitch; it is not a separate prediction from the bore diameter. Exact modelling would require the hole diameters, wall thickness and more measurements.</p>
    <p class="fine">Further reading: <a href="https://www.phys.unsw.edu.au/jw/fluteacoustics.html" target="_blank" rel="noopener noreferrer">UNSW — Flute acoustics</a> and <a href="https://phys.unsw.edu.au/jw/musFAQ.html" target="_blank" rel="noopener noreferrer">acoustic end corrections</a>.</p>
  </section>

  <section class="panel">
    <h2>My Sa and the different octaves</h2>
    <p>Doubling a frequency raises it one octave. With {{ selected.name }} as middle Sa, {{ selectedOctaves[0].name }} becomes lower Sa and {{ selectedOctaves[2].name }} becomes upper Sa. These are reference pitches, not a guarantee your flute can produce every register.</p>
    <div class="table-scroll">
      <table class="octave-table">
        <thead><tr><th>Note</th><th>Frequency</th><th>Acoustic length</th><th>Carnatic register</th></tr></thead>
        <tbody><tr v-for="pitch in selectedOctaves" :key="pitch.name" :class="{highlighted:pitch.register === 'Middle'}"><th scope="row">{{ pitch.name }} <ToneButton :pitch="pitch" compact /></th><td>{{ pitch.frequency.toFixed(2) }} Hz</td><td>{{ pitch.length.toFixed(2) }} cm</td><td>{{ pitch.register }}</td></tr></tbody>
      </table>
    </div>
    <p class="fine">Values use equal temperament with A4 = 440 Hz. For a higher harmonic, the length column indicates the equivalent ideal pipe's fundamental length, not an actual change in the flute's length.</p>
    <a href="#swara-reference" class="profile-link">Explore the swara reference →</a>
  </section>
</template>

<style scoped>
.profile-top{display:flex;justify-content:space-between;align-items:flex-start;gap:16px;flex-wrap:wrap;margin-bottom:14px}
.profile-label{font-size:13px;margin:0;color:var(--muted);font-weight:600}
.profile-pitch{display:flex;align-items:center;gap:12px;margin:4px 0}
.profile-pitch strong{font-size:48px;line-height:1.1;color:var(--teal)}
.profile-frequency{font-size:14px;margin:0}
.profile-action{display:flex;flex-direction:column;gap:9px;align-items:flex-start;font-size:13px}
.profile-action button{background:var(--teal);color:white;border:0;border-radius:6px;padding:9px 13px;font-weight:600}
.selected-sa{font-weight:600;color:var(--teal)}
.flute-sketch{max-width:740px;margin:22px auto 12px;padding:8px 0}
.hole-numbers,.profile-flute{display:grid;grid-template-columns:repeat(9,minmax(0,1fr));align-items:center;justify-items:center}
.hole-numbers{font-size:11px;color:var(--muted);padding:0 8px;margin:0 0 6px}
.profile-flute{background:linear-gradient(180deg,#e1bc7c,#b78342 55%,#d6ad69);border:1px solid #ac7d43;border-radius:12px;min-height:48px;padding:10px 8px}
.profile-flute .hole,.profile-flute .blow-hole{width:clamp(12px,2.8vw,21px);margin:0}
.dimension-row{display:grid;grid-template-columns:repeat(9,minmax(0,1fr));padding:0 8px;margin-top:8px}
.hole-distance{grid-column:1/5;margin:0 12.5%;border-top:1px solid #708481;border-left:1px solid #708481;border-right:1px solid #708481;padding:6px 0;text-align:center;font-size:11px;color:#455e59}
.whole-distance{border-top:1px solid #a5b5b1;border-left:1px solid #a5b5b1;border-right:1px solid #a5b5b1;text-align:center;font-size:12px;padding:6px 0;color:#455e59;margin-top:8px}
.measurements{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:9px;margin:18px 0 0}
.measurements div{border:1px solid var(--line);border-radius:8px;padding:12px}
.measurements dt,.measurements small{color:var(--muted);font-size:12px}
.measurements dd{font-weight:700;font-size:21px;margin:5px 0;color:var(--teal);font-variant-numeric:tabular-nums}
.formula-grid{display:grid;grid-template-columns:1fr 1fr;gap:12px;margin:16px 0}
.formula-grid>div{background:var(--pale);border-radius:8px;padding:16px;display:grid;gap:6px}
.formula-grid span,.formula-grid small{font-size:12px;color:var(--muted)}
.formula-grid strong{font-size:20px;color:var(--teal)}
.variables{font-size:14px;margin:16px 0}.variables>div{display:flex;gap:12px;padding:5px 0}.variables dt{font-weight:700;min-width:22px;color:var(--teal)}.variables dd{margin:0;color:#495b61}
.calculation{display:grid;gap:8px;border:1px solid var(--line);border-radius:8px;padding:14px;margin:14px 0;color:#46595c;font-size:14px}.calculation b{color:#253f3b;font-variant-numeric:tabular-nums}.calculation span{font-size:13px}
.length-chart{display:grid;gap:13px;margin:24px 0}.length-row>div:first-child{display:flex;justify-content:space-between;gap:8px;font-size:13px;margin-bottom:6px;color:#46595c}.length-row strong{white-space:nowrap;font-variant-numeric:tabular-nums}.length-track{height:12px;background:#f0f3f3;border-radius:4px;overflow:hidden}.length-track>div{height:100%;border-radius:4px}.reference{background:#8a9aa6}.selected{background:var(--teal)}.physical{background:#bc945a}
.octave-table{min-width:440px}.profile-link{display:inline-block;margin-top:14px;font-size:14px;font-weight:650}
@media(max-width:560px){.measurements{grid-template-columns:1fr}.measurements div{display:grid;grid-template-columns:1fr auto;align-items:center;gap:4px 10px}.measurements dd{font-size:18px;margin:0}.measurements small{grid-column:2}.formula-grid{grid-template-columns:1fr}.hole-distance{font-size:10px;margin:0 8%}.length-row>div:first-child{font-size:12px}}
</style>
