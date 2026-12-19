<script setup lang="ts">
import { computed, ref } from 'vue'
import { families, noteAt, pitchNames, swaras } from './swaras'

const buildCommit = document.querySelector('meta[name="build-commit"]')?.getAttribute('content') || 'local'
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
        <p class="lead">Learn what a musical note is, how Carnatic music names its notes, and what that means when you play your flute.</p>
      </section>
      <section id="terms">
        <h2>Start here: Music terminology</h2>
        <p>You do not need any music theory to begin. Pick up your flute, make a steady sound, and think about whether it sounds high or low.</p>
        <dl class="terms-grid">
          <div><dt>Pitch</dt><dd>How high or low a sound is. A low flute note sounds deep; a high note sounds higher and lighter. Pitch is different from loudness: a note can be high and still be quiet.</dd></div>
          <div><dt>Frequency (Hz)</dt><dd>Sound is caused by vibrations. Frequency counts how many times something vibrates in one second. If the flute's air vibrates 392 times per second, its frequency is 392 Hz. Faster vibrations generally mean a higher pitch.</dd></div>
          <div><dt>Western note names (F4, G4)</dt><dd>Western music names its notes A, B, C, D, E, F and G. The number tells us which range of high or low notes we mean. For example, F5 is a higher version of F4.</dd></div>
          <div><dt>Semitone, sharp and flat</dt><dd>A semitone is one small step on a piano keyboard (including black keys). F♯ (F sharp) is one step above F; G is two steps above F. B♭ (B flat) is one step below B.</dd></div>
          <div><dt>Sa (Shadjam)</dt><dd>Think of Sa as your home note or starting point. All the other Carnatic notes are measured from it. If your flute's home note is F4, then F4 is your Sa (about 349.23 Hz on a tuner).</dd></div>
          <div><dt>Swara</dt><dd>A Carnatic musical note, named according to its position from Sa and how it is used in a melody. The seven basic names are Sa, Ri, Ga, Ma, Pa, Dha and Ni. They are like the syllables Do, Re, Mi, and so on.</dd></div>
          <div><dt>Swarasthana</dt><dd>The place where a swara sits compared with Sa. If Sa is F, R₂ is two semitone steps higher, at G. Some differently named swaras can sit at the same place.</dd></div>
          <div><dt>Octave and sthayi</dt><dd>Play F4, then a higher F (F5). They sound similar, but F5 has twice the frequency. The distance between them is one octave. Sthayi is the range you are playing in, such as middle or upper.</dd></div>
          <div><dt>Raga</dt><dd>A way of making a melody using particular swaras and particular ways of moving between them. Two ragas may even use the same notes but sound different because of how those notes are played.</dd></div>
          <div><dt>Shruti and gamaka</dt><dd>During practice, shruti commonly means the reference pitch you tune to. A gamaka is a movement or ornament in a note, such as a controlled pitch slide or oscillation. You'll learn these after the basics.</dd></div>
        </dl>
      </section>
      <section id="pitch-vs-swara" class="panel">
        <h2>Pitch vs. swara: What's the difference?</h2>
        <p><strong>Pitch is how high or low a sound is. A swara is the name we give that note in Carnatic music, based on our starting note (Sa) and the melody we are playing.</strong></p>
        <p>Imagine you blow into your flute and a tuner (an app that tells you what note you are playing) shows G4. You have not changed your sound. But if you change which note you call Sa, the name of that swara can change:</p>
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
        <p>Keep Sa at F. In the raga Shankarabharanam, the G pitch is named R₂ (a form of Ri). In the raga Ganamurti, F♯ is already used as Ri (R₁), so the G pitch is named G₁ (a form of Ga). It is the same basic pitch but has a different name.</p>
        <p class="fine">You can use the same basic finger position for the two names. When playing a raga, small changes of pitch and expressive movements may differ. The tuner only tells you the pitch; it cannot tell you which raga you are playing.</p>
        <a class="terms-link" href="#reference">Try changing Sa in the swara reference →</a>
      </section>
      <section id="families">
        <h2>Seven basic swaras</h2>
        <p>Start by remembering these seven names. Sa is your starting note. Pa has just one form, as does Sa. The other five swaras have different forms, such as R₁ and R₂, which sit at different pitch positions.</p>
        <div class="families">
          <article v-for="family in families" :key="family.syllable" class="family">
            <strong>{{ family.syllable }}</strong>
            <span>{{ family.name }}</span>
            <small>{{ family.count }} {{ family.count === 1 ? 'form' : 'forms' }}</small>
          </article>
        </div>
        <div class="concept"><b>7</b> basic swaras <span>→</span> <b>16</b> named forms <span>→</span> <b>12</b> distinct pitch positions per octave. Four pairs of names share the same basic pitch position.</div>
      </section>
      <section id="reference" class="panel swara-reference">
        <div class="section-header">
          <div>
            <h2>Swara reference</h2>
            <p>All sixteen swara names fit into twelve pitch positions. Choose your flute's Sa and octave to see the matching notes and tuner frequencies.</p>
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
        <p class="fine"><span class="shared-key" aria-hidden="true"></span> Shaded rows show two swara names that have the same basic pitch. Upper Sa is {{ noteAt(tonic, octave, 12).name }} ({{ noteAt(tonic, octave, 12).frequency.toFixed(2) }} Hz), one octave above {{ tonicLabel }}.</p>
        <p class="fine">These frequencies match the usual piano and digital tuner settings (A4 = 440 Hz). The exact pitch of a Carnatic note may vary slightly depending on how it is played.</p>
      </section>
      <section id="flute" class="panel">
        <h2>What this means on your Carnatic flute</h2>
        <p>On many Carnatic bamboo flutes, you can play Sa by covering the first two finger holes nearest your mouth. Lift the second finger to try R₂. Check these notes with a tuner, because your flute may be different.</p>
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
        <p class="fine">The leftmost hole is where you blow, not a hole to cover with a finger. The pictures show a typical eight-hole Carnatic flute. To find R₁, uncover the second hole a little at a time; it may not be exactly halfway. Your blowing and flute shape also affect the sound.</p>
      </section>
      <section id="practice">
        <h2>Try it on your flute</h2>
        <ol class="practice">
          <li><b>Find Sa.</b> Hold a steady sound for a few seconds. Check whether your tuner reads {{ tonicLabel }} (or a different octave).</li>
          <li><b>Locate Pa.</b> Aim for {{ pa.name }} ({{ pa.frequency.toFixed(2) }} Hz), seven semitones above Sa.</li>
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
        <p class="fine build-version">Build: <a v-if="buildCommit !== 'local'" :href="'https://github.com/plasmon360/carnatic-flute-companion/commit/' + buildCommit" target="_blank" rel="noopener noreferrer" :title="buildCommit">{{ buildCommit.slice(0, 8) }}</a><span v-else>local</span> · <a href="./version.txt">Full commit ID</a></p>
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
