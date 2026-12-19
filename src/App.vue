<script setup lang="ts">
import { computed, ref } from 'vue'
import { families, namesAt, noteAt, pitchNames, swaras } from './swaras'

const tonic = ref(5)
const octave = ref(4)
const selected = ref(0)
const selectedPitch = computed(() => noteAt(tonic.value, octave.value, selected.value))
const tonicLabel = computed(() => noteAt(tonic.value, octave.value, 0).name)
const positions = computed(() => Array.from({ length: 13 }, (_, offset) => ({
  offset, names: namesAt(offset), ...noteAt(tonic.value, octave.value, offset),
})))
const selectedNames = computed(() => selected.value === 12
  ? [{ symbol: 'S′', name: 'Upper Shadjam' }]
  : swaras.filter(s => s.offset === selected.value))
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
        <a href="#families">Seven basic swaras</a>
        <a href="#explorer">Pitch explorer</a>
        <a href="#reference">All 16 swaras</a>
        <a href="#flute">On your flute</a>
        <a href="#practice">Practice</a>
      </nav>
      <div class="next-lesson"><span class="nav-label">Up next</span><p>Ragas and scale comparison</p><small>Not added yet</small></div>
    </aside>
    <main id="main">
      <section class="intro">
        <p class="eyebrow">Lesson 1 · Foundations</p>
        <h1>Understand the swara system</h1>
        <p class="lead">Learn how Carnatic notes are named, how they relate to your Sa, and how to find them on the bamboo flute.</p>
      </section>
      <section id="families">
        <h2>Seven basic swaras</h2>
        <p>Unlike a fixed Western note name, <strong>Sa is relative to your chosen tonic</strong>. The remaining swaras are pitch relationships to Sa. Sa and Pa have one form each; Ri, Ga, Ma, Dha and Ni have variants.</p>
        <div class="families">
          <article v-for="family in families" :key="family.syllable" class="family">
            <strong>{{ family.syllable }}</strong>
            <span>{{ family.name }}</span>
            <small>{{ family.count }} {{ family.count === 1 ? 'form' : 'forms' }}</small>
          </article>
        </div>
        <div class="concept"><b>7</b> basic swaras <span>→</span> <b>16</b> named forms <span>→</span> <b>12</b> distinct pitch positions per octave. Four pairs of swara names share the same nominal pitch.</div>
      </section>
      <section id="explorer" class="panel explorer">
        <div class="section-header">
          <div><h2>Explore pitch positions</h2><p>Select a position to see its swara names and tuning reference.</p></div>
          <div class="controls">
            <label>Sa<select v-model.number="tonic" aria-label="Sa note"><option v-for="(name, i) in pitchNames" :key="name" :value="i">{{ name }}</option></select></label>
            <label>Octave<select v-model.number="octave" aria-label="Sa octave"><option v-for="n in [3,4,5]" :key="n" :value="n">{{ n }}</option></select></label>
          </div>
        </div>
        <div class="pitch-strip" aria-label="Chromatic pitch positions">
          <button v-for="pos in positions" :key="pos.offset" type="button" :class="{ active: selected === pos.offset, fixed: pos.offset === 0 || pos.offset === 7 || pos.offset === 12 }" :aria-pressed="selected === pos.offset" @click="selected = pos.offset">
            <span class="offset">{{ pos.offset }}</span><b>{{ pos.note }}</b><span class="symbols">{{ pos.names.join(' / ') }}</span>
          </button>
        </div>
        <div class="pitch-detail" aria-live="polite">
          <div class="pitch-identity"><span class="muted">Selected pitch</span><strong>{{ selectedPitch.name }}</strong><span>{{ selectedPitch.frequency.toFixed(2) }} Hz</span></div>
          <div class="pitch-names"><span class="muted">Carnatic swara{{ selectedNames.length > 1 ? 's' : '' }}</span><div v-for="entry in selectedNames" :key="entry.symbol"><b>{{ entry.symbol }}</b> {{ entry.name }}</div><small v-if="selectedNames.length > 1">Same pitch position, different names depending on raga context.</small></div>
          <div class="pitch-distance"><span class="muted">From Sa</span><strong>{{ selected }} semitone{{ selected === 1 ? '' : 's' }}</strong></div>
        </div>
        <p class="fine">Frequencies use the Western equal-tempered reference A4 = 440 Hz. Actual Carnatic intonation can differ; use this as a tuner guide rather than a rule for gamakas.</p>
      </section>
      <section id="reference">
        <h2>All 16 swaras</h2>
        <p>Sa = {{ tonicLabel }}. Choose any row or pitch position to highlight its corresponding note.</p>
        <div class="table-scroll">
          <table>
            <thead><tr><th scope="col">Swara</th><th scope="col">Full name</th><th scope="col">Western note</th><th scope="col" class="numeric">Semitones</th><th scope="col" class="numeric">Frequency (Hz)</th></tr></thead>
            <tbody>
              <tr v-for="s in swaras" :key="s.symbol" :class="{ highlighted: s.offset === selected }">
                <th scope="row"><button type="button" class="table-note" :aria-pressed="s.offset === selected" @click="selected = s.offset">{{ s.symbol }}</button></th>
                <td>{{ s.name }}</td><td>{{ noteAt(tonic, octave, s.offset).name }}</td><td class="numeric">{{ s.offset }}</td><td class="numeric">{{ noteAt(tonic, octave, s.offset).frequency.toFixed(2) }}</td>
              </tr>
            </tbody>
          </table>
        </div>
        <p class="fine">Equivalent nominal pitch pairs: R₂/G₁, R₃/G₂, D₂/N₁ and D₃/N₂. Upper Sa repeats the tonic an octave higher. For {{ tonicLabel }} this is {{ noteAt(tonic, octave, 12).name }}.</p>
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
          <li><a href="https://karnatica.com/en/about/melakarta/swaras" target="_blank" rel="noopener noreferrer">Karnatica — Swaras and swarasthanas</a></li>
          <li><a href="https://research-repository.griffith.edu.au/server/api/core/bitstreams/2dbb8cb8-93b3-432b-a192-d89cf8257ac5/content#page=110" target="_blank" rel="noopener noreferrer">Charulatha Mani — Karnatik pitch positions, Table 4.1</a></li>
          <li><a href="https://breathemusicacademy.com/wp-content/uploads/2025/01/Getting-started-on-Carnatic-Flute-Blowing-and-basic-exercises.pdf#page=6" target="_blank" rel="noopener noreferrer">Breathe Music Academy — Sa and Ri fingering</a></li>
        </ul>
      </footer>
    </main>
  </div>
</template>
