<script setup lang="ts">
import { computed, ref } from 'vue'
import { families, noteAt, pitchNames, swaras } from './swaras'

const tonic = ref(5)
const octave = ref(4)
const tonicLabel = computed(() => noteAt(tonic.value, octave.value, 0).name)
const positions = computed(() => Array.from({ length: 12 }, (_, offset) => ({
  offset,
  entries: swaras.filter(s => s.offset === offset),
  ...noteAt(tonic.value, octave.value, offset),
})))
const riExample = computed(() => [0, 1, 2].map(offset => ({
  symbol: ['S', 'R₁', 'R₂'][offset],
  ...noteAt(tonic.value, octave.value, offset),
})))
const pa = computed(() => noteAt(tonic.value, octave.value, 7))
</script>

<template>
  <a class="skip" href="#main">Skip to lesson</a>
  <header class="topbar">
    <a class="brand" href="#main" aria-label="Carnatic Flute Companion home">
      <span class="brand-mark" aria-hidden="true"><i></i><i></i><i></i><i></i></span>
      <span>Carnatic Flute <strong>Companion</strong></span>
    </a>
    <span class="instrument">Carnatic venu · {{ tonicLabel }} Sa</span>
  </header>
  <div class="layout">
    <aside class="sidebar">
      <div class="side-heading">Learn</div>
      <a class="current" href="#main" aria-current="page">Swara fundamentals</a>
      <nav aria-label="On this lesson">
        <span class="nav-label">On this lesson</span>
        <a href="#terms">Music terminology</a>
        <a href="#pitch-vs-swara">Pitch vs. swara</a>
        <a href="#families">Seven basic swaras</a>
        <a href="#reference">Swara reference</a>
        <a href="#flute">On your flute</a>
        <a href="#practice">Practice</a>
      </nav>
      <div class="next-lesson"><span class="nav-label">Up next</span><p>Ragas and scale comparison</p><small>Not added yet</small></div>
    </aside>
    <main id="main">
      <section class="intro">
        <p class="eyebrow">Lesson 1 · Foundations</p>
        <h1>Understand the swara system</h1>
        <p class="lead">Start with the language of music, then learn how Carnatic notes are named and played on the bamboo flute.</p>
      </section>
      <section id="terms">
        <h2>Start here: Music terminology</h2>
        <dl class="terms-grid">
          <div><dt>Frequency (Hz)</dt><dd>A physical measurement of how often a sound wave vibrates per second. A vibration repeating 392 times each second has a frequency of 392 Hz.</dd></div>
          <div><dt>Pitch</dt><dd>How high or low a sound is perceived. A flute tone with a higher fundamental frequency generally sounds higher in pitch. For example, G4 is higher than F4.</dd></div>
          <div><dt>Sa (Shadjam) / tonic</dt><dd>The reference note in Carnatic music. The performer chooses Sa to suit their instrument or voice. On this website we start with F4 (about 349.23 Hz).</dd></div>
          <div><dt>Swara</dt><dd>A musical note understood relative to Sa and its role in a raga. Sa, Ri, Ga, Ma, Pa, Dha and Ni are the seven basic swara names. A swara is not tied to one absolute frequency.</dd></div>
          <div><dt>Swarasthana</dt><dd>A specific pitch position relative to Sa. For example, R₂ is two semitones above Sa in our equal-tempered reference. Some swara names share a swarasthana.</dd></div>
          <div><dt>Semitone</dt><dd>One of the twelve equal pitch steps in a Western equal-tempered octave. F to F♯ is one semitone; F to G is two. These steps are useful for comparing Carnatic swara positions with a chromatic tuner.</dd></div>
          <div><dt>Octave and sthayi</dt><dd>An octave is the interval between a note and its next higher equivalent, where the frequency doubles. F4 and F5 are one octave apart; both are Sa if F is your tonic. Sthayi refers to the register, such as middle or upper.</dd></div>
          <div><dt>Raga</dt><dd>A framework for melody that includes particular swaras, characteristic phrases, note movements and ornamentation. It is more than just a scale.</dd></div>
        </dl>
        <p class="fine">Shruti (also spelled sruti) often refers to the tonic or tuning reference in practice; in Carnatic theory it can also refer to finer pitch distinctions. A gamaka is an expressive movement or ornament around a swara.</p>
      </section>
      <section id="pitch-vs-swara" class="panel">
        <h2>Pitch vs. swara: What's the difference?</h2>
        <p><strong>Pitch tells us how high or low the sound is. Swara tells us how that musical note relates to Sa and functions in a raga.</strong></p>
        <p>Imagine your chromatic tuner detects G4 (approximately 392 Hz). The pitch stays the same, but its swara identity depends on your reference note and the raga:</p>
        <div class="table-scroll">
          <table>
            <thead><tr><th scope="col">Chosen Sa</th><th scope="col">Sound on flute</th><th scope="col">Distance from Sa</th><th scope="col">Possible swara</th></tr></thead>
            <tbody>
              <tr><td>F4 (349.23 Hz)</td><td>G4 (392.00 Hz)</td><td>2 semitones</td><td><strong>R₂ or G₁</strong></td></tr>
              <tr><td>G4 (392.00 Hz)</td><td>G4 (392.00 Hz)</td><td>0 semitones</td><td><strong>S</strong></td></tr>
            </tbody>
          </table>
        </div>
        <h3>Why can R₂ and G₁ be the same pitch?</h3>
        <p>With Sa at F, both occupy the same nominal swarasthana (G). In Shankarabharanam, this position is called R₂. In Ganamurti, the same position is called G₁ because that raga already uses R₁ (F♯) as its Ri.</p>
        <p class="fine">The basic steady-note pitch and fingering may match; the actual intonation and gamakas can vary. A tuner measures frequency, not the raga or swara's musical function.</p>
        <a class="terms-link" href="#reference">Try changing Sa in the swara reference →</a>
      </section>
      <section id="families">
        <h2>Seven basic swaras</h2>
        <p>Unlike a fixed Western note name, <strong>Sa is your chosen tonic</strong>. The remaining swaras are pitch relationships to Sa. Sa and Pa have one form each; Ri, Ga, Ma, Dha and Ni have variants.</p>
        <div class="families">
          <article v-for="family in families" :key="family.syllable" class="family">
            <strong>{{ family.syllable }}</strong>
            <span>{{ family.name }}</span>
            <small>{{ family.count }} {{ family.count === 1 ? 'form' : 'forms' }}</small>
          </article>
        </div>
        <div class="concept"><b>7</b> basic swaras <span>→</span> <b>16</b> named forms <span>→</span> <b>12</b> distinct pitch positions per octave. Four pairs of swara names share the same nominal pitch.</div>
      </section>
      <section id="reference" class="panel swara-reference">
        <div class="section-header">
          <div>
            <h2>Swara reference</h2>
            <p>All sixteen named swaras, grouped by their twelve distinct pitch positions. Change Sa or the octave to update every Western note and frequency.</p>
          </div>
          <div class="controls">
            <label>Sa<select v-model.number="tonic" aria-label="Sa note"><option v-for="(name, i) in pitchNames" :key="name" :value="i">{{ name }}</option></select></label>
            <label>Octave<select v-model.number="octave" aria-label="Sa octave"><option v-for="n in [3,4,5]" :key="n" :value="n">{{ n }}</option></select></label>
          </div>
        </div>
        <div class="table-scroll reference-table">
          <table>
            <thead><tr><th scope="col">Swara</th><th scope="col">Full name</th><th scope="col">Western note</th><th scope="col" class="numeric">Semitones from Sa</th><th scope="col" class="numeric">Frequency (Hz)</th></tr></thead>
            <tbody>
              <tr v-for="pos in positions" :key="pos.offset" :class="{ 'shared-pitch': pos.entries.length > 1 }">
                <th scope="row"><span v-for="entry in pos.entries" :key="entry.symbol" class="swara-symbol">{{ entry.symbol }}</span></th>
                <td><span v-for="entry in pos.entries" :key="entry.symbol" class="swara-full-name">{{ entry.name }}</span></td>
                <td>{{ pos.name }}</td><td class="numeric">{{ pos.offset }}</td><td class="numeric">{{ pos.frequency.toFixed(2) }}</td>
              </tr>
            </tbody>
          </table>
        </div>
        <p class="fine"><span class="shared-key" aria-hidden="true"></span> Shaded rows show two swara names sharing one nominal pitch. Upper Sa is {{ noteAt(tonic, octave, 12).name }} ({{ noteAt(tonic, octave, 12).frequency.toFixed(2) }} Hz), one octave above {{ tonicLabel }}.</p>
        <p class="fine">The frequencies use Western equal temperament with A4 = 440 Hz. Actual Carnatic intonation and gamakas can differ.</p>
      </section>
      <section id="flute" class="panel">
        <h2>What this means on your Carnatic flute</h2>
        <p>On a common Carnatic transverse bamboo flute, Sa is played with the first two finger holes nearest the blowing hole closed. Opening the second hole may give R₂. Your flute may be different; confirm its actual pitch and fingering with a tuner.</p>
        <div class="flute-examples">
          <article v-for="(pitch,i) in riExample" :key="pitch.symbol">
            <div class="example-title"><b>{{ pitch.symbol }}</b><span>{{ pitch.name }} · {{ pitch.frequency.toFixed(2) }} Hz</span></div>
            <div class="flute" role="img" :aria-label="['First two holes closed; remaining holes open', 'First hole closed, second partly covered; remaining holes open', 'First hole closed; remaining holes open'][i]">
              <span class="blow-hole"></span><span v-for="hole in 8" :key="hole" class="hole" :class="{ closed: hole === 1 || (hole === 2 && i === 0), partial: hole === 2 && i === 1 }"></span>
            </div>
            <p>{{ ['Typical Sa fingering', 'Gradually uncover the second hole from Sa', 'Typical Ri₂ fingering'][i] }}</p>
          </article>
        </div>
        <div class="legend"><span><i class="legend-hole closed"></i> Closed</span><span><i class="legend-hole partial"></i> Partial</span><span><i class="legend-hole"></i> Open</span></div>
        <p class="fine">The separate leftmost hole in the diagram is the blowing hole, not a finger hole. These drawings illustrate an eight-hole venu, not verified measurements. Half-holing is not necessarily exactly 50% coverage. A flute's octave and pitch depend on blowing and instrument construction.</p>
      </section>
      <section id="practice">
        <h2>Try it on your flute</h2>
        <ol class="practice">
          <li><b>Find Sa.</b> Sustain a clear tone and check whether your tuner reads {{ tonicLabel }} (or a different octave).</li>
          <li><b>Locate Pa.</b> Its nominal reference is {{ pa.name }} ({{ pa.frequency.toFixed(2) }} Hz), seven semitones above Sa.</li>
          <li><b>Find two Ri variants.</b> Move gradually from {{ riExample[0].name }} to {{ riExample[2].name }} and aim for {{ riExample[1].name }} between them.</li>
        </ol>
        <p class="fine">You are ready for the next lesson when you can explain the difference between a swara and its pitch position, and identify Sa and at least one Ri on your flute.</p>
      </section>
      <footer>
        <h2>References</h2>
        <ul>
          <li><a href="https://eescholars.iitm.ac.in/sites/default/files/eethesis/ee12b110.pdf#page=11" target="_blank" rel="noopener noreferrer">IIT Madras — Introduction to Carnatic music concepts (section 1.2)</a></li>
          <li><a href="https://karnatica.com/en/about/melakarta/swaras" target="_blank" rel="noopener noreferrer">Karnatica — Swaras and swarasthanas</a></li>
          <li><a href="https://research-repository.griffith.edu.au/server/api/core/bitstreams/2dbb8cb8-93b3-432b-a192-d89cf8257ac5/content#page=110" target="_blank" rel="noopener noreferrer">Charulatha Mani — Karnatik pitch positions, Table 4.1</a></li>
          <li><a href="https://melakarta.nathanielschool.com/learn/raga/3" target="_blank" rel="noopener noreferrer">Nathaniel School of Music — Ganamurti (Melakarta 3)</a></li>
          <li><a href="https://breathemusicacademy.com/wp-content/uploads/2025/01/Getting-started-on-Carnatic-Flute-Blowing-and-basic-exercises.pdf#page=6" target="_blank" rel="noopener noreferrer">Breathe Music Academy — Sa and Ri fingering</a></li>
        </ul>
      </footer>
    </main>
  </div>
</template>

<style scoped>
.terms-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 12px;
  margin: 18px 0;
}
.terms-grid > div {
  border: 1px solid var(--line);
  border-radius: 8px;
  padding: 16px;
}
.terms-grid dt {
  font-weight: 700;
  color: var(--teal);
  margin-bottom: 7px;
  font-size: 15px;
}
.terms-grid dd {
  margin: 0;
  color: #495b61;
  font-size: 14px;
  line-height: 1.6;
}
#pitch-vs-swara h3 {
  font-size: 16px;
  margin: 20px 0 8px;
}
#pitch-vs-swara .table-scroll table {
  min-width: 520px;
}
.terms-link {
  display: inline-block;
  font-size: 14px;
  font-weight: 650;
  margin-top: 16px;
  text-underline-offset: 3px;
}
@media (max-width: 600px) {
  .terms-grid { grid-template-columns: 1fr; gap: 8px; }
  .terms-grid > div { padding: 13px; }
}
.reference-table {
  margin-top: 20px;
}
.reference-table table {
  min-width: 625px;
}
.reference-table .shared-pitch {
  background: var(--pale);
}
.swara-symbol, .swara-full-name {
  display: block;
  line-height: 1.6;
}
.swara-symbol {
  color: var(--teal);
  font-weight: 700;
}
.shared-key {
  display: inline-block;
  width: 11px;
  height: 11px;
  margin-right: 3px;
  vertical-align: -1px;
  border: 1px solid #c4dcd4;
  background: var(--pale);
  border-radius: 2px;
}
</style>
