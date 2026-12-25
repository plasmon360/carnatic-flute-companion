<script setup lang="ts">
import { computed, nextTick, onMounted, onUnmounted, provide, ref, watch } from 'vue'
import ToneButton from './ToneButton.vue'
import TanpuraDrone from './TanpuraDrone.vue'
import { createMicrophonePitch, microphoneKey } from './useMicrophonePitch'
import PitchDetector from './PitchDetector.vue'
import LongNotePractice from './LongNotePractice.vue'
import FreePracticeRecorder from './FreePracticeRecorder.vue'
import MyFlute from './MyFlute.vue'
import FingeringChart from './FingeringChart.vue'
import GuidedPractice from './GuidedPractice.vue'
import PracticeProgress from './PracticeProgress.vue'
import { defaultScale, scaleId, scaleOptions, scalePitch } from './fluteScale'
import { TonePlayer, toneKey, createToneControls, type ToneSound } from './tonePlayer'
import { readInstrument, readInstrumentScale, instrumentKey, instrumentScaleKey, hindustaniSwaras, type Instrument } from './instrument'
import { fingeringCards, describeFingering } from './fingeringChart'
import { families, noteAt, swaras } from './swaras'

const toneSound = ref<ToneSound>('flute')
const volume = ref(60)
const toneControls = createToneControls(new TonePlayer(), toneSound, volume)
const { playing, playingName, audioError, stop: stopTone } = toneControls
provide(toneKey, toneControls)
const microphone = createMicrophonePitch(stopTone)
provide(microphoneKey, microphone)
const { state: micState, message: micMessage, start: startMic, stop: stopMic } = microphone
onMounted(() => window.addEventListener('pagehide', stopMic))
onUnmounted(() => { window.removeEventListener('pagehide', stopMic); stopMic() })
watch([toneSound, volume], stopTone)
onUnmounted(stopTone)
const storage={getItem:(key:string)=>localStorage.getItem(key)}
const instrument=ref<Instrument>(readInstrument(storage))
const bansuri=computed(()=>instrument.value==='bansuri')
const fluteScale=ref(readInstrumentScale(storage,instrument.value))
const selectedScale=computed({
  get:()=>scaleId(fluteScale.value),
  set:(id:string)=>{
    const choice=scaleOptions.flatMap(g=>g.options).find(o=>o.id===id)
    if(choice) fluteScale.value={...choice.scale}
  }
})
const tonic=computed(()=>fluteScale.value.tonic)
const octave=computed(()=>fluteScale.value.octave)
const exampleSa=computed(()=>scalePitch(fluteScale.value))
const exampleRi1=computed(()=>scalePitch(fluteScale.value,1))
const exampleRi2=computed(()=>scalePitch(fluteScale.value,2))
const exampleUpperSa=computed(()=>scalePitch(fluteScale.value,12))
const exampleMa1=computed(()=>scalePitch(fluteScale.value,5))
const exampleMa2=computed(()=>scalePitch(fluteScale.value,6))
watch(fluteScale,scale=>{
  stopTone()
  try{localStorage.setItem(instrumentScaleKey(instrument.value),JSON.stringify(scale))}catch{/* Preference stays active for this visit. */}
})

const buildCommit = document.querySelector('meta[name="build-commit"]')?.getAttribute('content') || 'local'
const carnaticLessons = [
  { id: 'sound', title: 'Sound and pitch', description: 'Frequency, note names and octaves.', intro: 'Begin with the sounds your flute makes. You do not need to know any music theory.' },
  { id: 'swaras', title: 'Sa and swaras', description: 'Understand Carnatic note names.', intro: 'Now that you understand pitch, learn how Carnatic music names notes around a starting note called Sa.' },
  { id: 'swara-reference', title: 'Swara reference', description: 'Look up notes for your scale.', intro: 'Use this table whenever you need to look up a swara or its matching note on a tuner.' },
  { id: 'my-flute', title: 'My flute', description: 'Flute measurements and acoustic reference.', intro: 'Understand your own bamboo flute and the physics behind its pitch.' },
  { id: 'flute-practice', title: 'On your flute', description: 'Put the ideas into practice.', intro: 'Try making a steady note and explore how changing a finger position changes the pitch.' },
  { id: 'fingering-chart', title: 'Fingering chart', description: '12 pitches and raga fingerings.', intro: 'Explore the finger positions and listen to each reference note on your selected flute scale.' },
  { id: 'pitch-detector', title: 'Pitch detector', description: 'Check what note you are playing.', intro: 'Play a note into your microphone to see its pitch, frequency and possible swaras.' },
  { id: 'free-practice', title: 'Practice recorder', description: 'Record, listen and inspect tone quality.', intro: 'Play freely, listen back, and optionally analyze pitch, harmonics and air noise.' },
  { id: 'long-note', title: 'Long-note practice', description: 'Measure pitch and volume steadiness.', intro: 'Hold one note on your flute and see how its pitch and amplitude change over time.' },
  { id: 'guided-practice', title: 'Guided practice', description: 'Play exercises and track progress.', intro: 'Play each swara at your own pace. Hold it steadily to move to the next note.' },
  { id: 'sarali-varisai', title: 'Sarali Varisai', description: '14 traditional exercises and tala.', intro: 'Learn one traditional exercise at a time.' },
  { id: 'progress', title: 'Practice progress', description: 'Track improvement and swara performance.', intro: 'Review your completed practice sessions and find weak spots.' },
] as const
type LessonId = typeof carnaticLessons[number]['id']
const lessons=computed(()=>bansuri.value?carnaticLessons.filter(l=>!['my-flute','sarali-varisai'].includes(l.id)).map(l=>({
  ...l, ...(l.id==='swaras'?{description:'Understand Hindustani note names.',intro:'Learn the seven swaras and their variants.'}:l.id==='fingering-chart'?{description:'Bilawal and all 12 pitches.',intro:'Explore six-hole bansuri fingerings.'}:l.id==='guided-practice'?{description:'Steady notes and simple alankars.'}:{}),
})):carnaticLessons)
function switchInstrument(next:Instrument){
  if(next===instrument.value)return
  stopTone()
  instrument.value=next
  fluteScale.value=readInstrumentScale(storage,next)
  try{localStorage.setItem(instrumentKey,next)}catch{}
  if(!lessons.value.some(l=>l.id===activeLesson.value)){activeLesson.value='sound';window.location.hash='sound'}
}
const aliases: Record<string, LessonId> = {
  terms: 'sound', families: 'swaras', 'pitch-vs-swara': 'swaras',
  explorer: 'swara-reference', reference: 'swara-reference',
  flute: 'flute-practice', practice: 'flute-practice',
}
function lessonFromHash(): LessonId {
  const hash = window.location.hash.slice(1)
  const candidate=lessons.value.find(lesson => lesson.id === hash)?.id ?? aliases[hash]
  return lessons.value.some(l=>l.id===candidate)?candidate!:'sound'
}
const activeLesson = ref<LessonId>(lessonFromHash())
const lessonIndex = computed(() => lessons.value.findIndex(lesson => lesson.id === activeLesson.value))
const currentLesson = computed(() => lessons.value[lessonIndex.value])
const previousLesson = computed(() => lessons.value[lessonIndex.value - 1])
const nextLesson = computed(() => lessons.value[lessonIndex.value + 1])
async function handleHashChange() {
  if (window.location.hash === '#main') return
  activeLesson.value = lessonFromHash()
  await nextTick()
  window.scrollTo({ top: 0, behavior: 'instant' })
  document.getElementById('lesson-title')?.focus({ preventScroll: true })
}
onMounted(() => window.addEventListener('hashchange', handleHashChange))
onUnmounted(() => window.removeEventListener('hashchange', handleHashChange))

function useMySa() { fluteScale.value={...defaultScale} }
const tonicLabel = computed(() => noteAt(tonic.value, octave.value, 0).name)
const positions = computed(() => Array.from({ length: 12 }, (_, offset) => ({
  offset,
  entries: (bansuri.value?hindustaniSwaras:swaras).filter(s => s.offset === offset),
  ...noteAt(tonic.value, octave.value, offset),
})))
const riExample = computed(() => [0, 1, 2].map(offset => ({
  symbol: ['S', 'R₁', 'R₂'][offset],
  ...noteAt(tonic.value, octave.value, offset),
})))
const pa = computed(() => noteAt(tonic.value, octave.value, 7))
const upperSa = computed(() => noteAt(tonic.value, octave.value, 12))
watch([tonic, octave, activeLesson], stopTone)
</script>

<template>
  <a class="skip" href="#main">Skip to lesson</a>
  <header class="topbar">
    <a class="brand" href="#sound" aria-label="Indian Flute Companion home">
      <span class="brand-mark" aria-hidden="true"><i></i><i></i><i></i><i></i></span>
      <span>Indian Flute <strong>Companion</strong></span>
    </a>
    <div class="header-settings"><label class="instrument-picker">Instrument <select :value="instrument" @change="switchInstrument(($event.target as HTMLSelectElement).value as Instrument)"><option value="bansuri">Hindustani bansuri</option><option value="venu">Carnatic venu</option></select></label><div class="instrument global-scale"><label for="global-sa">Flute Sa</label><select id="global-sa" v-model="selectedScale"><optgroup v-for="group in scaleOptions" :key="group.octave" :label="'Octave '+group.octave"><option v-for="option in group.options" :key="option.id" :value="option.id">{{ option.scale.tonic===8?'G♯/A♭'+option.scale.octave:option.name }}</option></optgroup></select><span>{{ exampleSa.frequency.toFixed(2) }} Hz</span></div><button type="button" class="global-mic" :class="{ 'mic-on': micState === 'listening' }" :aria-pressed="micState === 'listening'" @click="micState === 'listening' || micState === 'requesting' ? stopMic() : startMic()">{{ micState === 'listening' ? '● Mic on · Stop' : micState === 'requesting' ? 'Cancel mic' : 'Start microphone' }}</button></div>
  </header>
  <div class="layout">
    <aside class="sidebar">
      <div class="side-heading">Swara fundamentals</div>
      <nav class="lesson-nav" aria-label="Foundation lessons">
        <a v-for="(lesson, index) in lessons" :key="lesson.id" :href="'#' + lesson.id" :class="{ current: activeLesson === lesson.id }" :aria-current="activeLesson === lesson.id ? 'page' : undefined">
          <span class="lesson-number">{{ index + 1 }}</span>
          <span class="lesson-nav-copy"><strong>{{ lesson.title }}</strong><small>{{ lesson.description }}</small></span>
        </a>
      </nav>
      <div v-if="!bansuri" class="next-lesson"><span class="nav-label">Next module</span><p>Ragas and scale comparison</p><small>Coming later</small></div>
    </aside>
    <main id="main" tabindex="-1" :class="{ 'chart-page': ['fingering-chart','guided-practice','sarali-varisai','progress'].includes(activeLesson) }">
      <section class="intro">
        <p v-if="!['fingering-chart','guided-practice','sarali-varisai','progress'].includes(activeLesson)" class="eyebrow">Swara fundamentals · {{ lessonIndex + 1 }} of {{ lessons.length }}</p>
        <h1 id="lesson-title" tabindex="-1">{{ currentLesson.title }}</h1>
        <p v-if="!['fingering-chart','guided-practice','sarali-varisai','progress'].includes(activeLesson)" class="lead">{{ currentLesson.intro }}</p>
      </section>
      <div v-if="activeLesson !== 'pitch-detector' && activeLesson !== 'progress'" class="audio-controls" aria-label="Reference sound settings">
        <div class="audio-settings">
          <label>Sound <select v-model="toneSound" aria-label="Reference sound"><option value="pure">Pure tone</option><option value="flute">Flute-like</option></select></label>
          <label class="volume-setting">Volume <input v-model.number="volume" type="range" min="0" max="100" step="5" :aria-valuetext="volume + '%'" aria-label="Reference volume"></label>
        </div>
        <div v-if="playing !== null" class="audio-now"><span aria-live="polite">Playing {{ playingName }}</span><button type="button" @click="stopTone">■ Stop</button></div>
        <p v-else-if="!['fingering-chart','guided-practice','sarali-varisai','progress'].includes(activeLesson)" class="audio-hint">Use the play buttons beside notes to hear them.</p>
      </div>
      <p v-if="micState === 'error'" class="audio-error" role="alert">{{ micMessage }}</p>
      <TanpuraDrone :flute-scale="fluteScale" />
      <p v-if="audioError && activeLesson !== 'pitch-detector' && activeLesson !== 'progress'" class="audio-error" role="alert">{{ audioError }}</p>
      <section v-if="activeLesson === 'sound'" id="terms">
        <div class="sound-example">
          <div><span>Lower pitch</span><strong>{{ exampleSa.name }}</strong><span>{{ exampleSa.frequency.toFixed(2) }} Hz</span><ToneButton :pitch="exampleSa" /></div>
          <div class="sound-arrow"><span>Pitch increases</span><span aria-hidden="true">→</span></div>
          <div><span>Higher pitch</span><strong>{{ exampleRi2.name }}</strong><span>{{ exampleRi2.frequency.toFixed(2) }} Hz</span><ToneButton :pitch="exampleRi2" /></div>
        </div>
        <dl class="terms-grid">
          <div><dt>Pitch</dt><dd>How high or low a sound is. A low flute note sounds deep; a high note sounds higher and lighter. Pitch is different from loudness: a note can be high and still be quiet.</dd></div>
          <div><dt>Frequency (Hz)</dt><dd>Sound is caused by vibrations. Frequency counts how many times something vibrates in one second. If the flute's air vibrates {{ exampleRi2.frequency.toFixed(0) }} times per second, its frequency is {{ exampleRi2.frequency.toFixed(0) }} Hz. <ToneButton :pitch="exampleRi2" compact /> Faster vibrations generally mean a higher pitch.</dd></div>
          <div><dt>Western note names ({{ exampleSa.name }}, {{ exampleRi2.name }})</dt><dd>Western music names its notes A, B, C, D, E, F and G. The number tells us which range of high or low notes we mean. For example, {{ exampleUpperSa.name }} <ToneButton :pitch="exampleUpperSa" compact /> is a higher version of {{ exampleSa.name }} <ToneButton :pitch="exampleSa" compact />.</dd></div>
          <div><dt>Semitone, sharp and flat</dt><dd>A semitone is one small step on a piano keyboard (including black keys). {{ exampleRi1.name }} <ToneButton :pitch="exampleRi1" compact /> is one step above {{ exampleSa.name }} <ToneButton :pitch="exampleSa" compact />; {{ exampleRi2.name }} <ToneButton :pitch="exampleRi2" compact /> is two steps above {{ exampleSa.name }}. {{ exampleMa1.name }} <ToneButton :pitch="exampleMa1" compact /> is one step below {{ exampleMa2.name }} <ToneButton :pitch="exampleMa2" compact />.</dd></div>
          <div><dt>Octave and {{ bansuri?'saptak':'sthayi' }}</dt><dd>Play {{ exampleSa.name }} <ToneButton :pitch="exampleSa" compact /> ({{ exampleSa.frequency.toFixed(2) }} Hz), then {{ exampleUpperSa.name }} <ToneButton :pitch="exampleUpperSa" compact /> ({{ exampleUpperSa.frequency.toFixed(2) }} Hz). They sound similar, but {{ exampleUpperSa.name }} has twice the frequency. The distance between them is one octave. {{ bansuri?'Saptak':'Sthayi' }} is the range you are playing in, such as middle or upper.</dd></div>
        </dl>
        <div class="concept"><b>Try it:</b> Play any steady note, then uncover one finger hole while playing. Notice how the pitch changes. If you use a tuner, watch the frequency change too.</div>
      </section>
      <section v-if="activeLesson === 'swaras' && bansuri" class="panel">
        <h2>Sa, Re, Ga, Ma, Pa, Dha, Ni</h2>
        <p>A swara is a note named by its relationship to Sa, your starting pitch. A pitch is the actual sound you hear and can measure in Hz. Your Sa is {{ exampleSa.name }} <ToneButton :pitch="exampleSa" compact />.</p>
        <div class="families"><article v-for="card in fingeringCards('bilawal',false,fluteScale)" :key="card.offset" class="family"><strong>{{ card.symbols[0] }}</strong><span>{{ card.name }}</span><ToneButton :pitch="card" compact /></article></div>
        <h3>Shuddha, Komal and Tivra</h3>
        <p>Shuddha means the natural form used in Bilawal thaat. Re, Ga, Dha and Ni each have a lower (komal) form. Ma has a higher (tivra) form. Sa and Pa stay fixed relative to the chosen tonic.</p>
        <p>These give twelve basic pitch positions per octave. Start with Bilawal's seven shuddha swaras before learning the other five.</p>
        <a class="terms-link" href="#swara-reference">Explore all 12 swaras →</a>
      </section>
      <section v-if="activeLesson === 'swaras' && !bansuri" id="carnatic-terms">
        <h2>Carnatic terms</h2>
        <dl class="terms-grid">
          <div><dt>Sa (Shadjam)</dt><dd>Think of Sa as your home note or starting point. All the other Carnatic notes are measured from it. On your flute, {{ exampleSa.name }} is the working home note (about {{ exampleSa.frequency.toFixed(2) }} Hz on a tuner). <ToneButton :pitch="exampleSa" compact /> Other instruments may use a different Sa.</dd></div>
          <div><dt>Swara</dt><dd>A Carnatic musical note, named according to its position from Sa and how it is used in a melody. The seven basic names are Sa, Ri, Ga, Ma, Pa, Dha and Ni. They are like the syllables Do, Re, Mi, and so on.</dd></div>
          <div><dt>Swarasthana</dt><dd>The place where a swara sits compared with Sa. If Sa is {{ exampleSa.name }}, R₂ is two semitone steps higher, at {{ exampleRi2.name }}. <ToneButton :pitch="exampleRi2" compact /> Some differently named swaras can sit at the same place.</dd></div>
          <div><dt>Raga</dt><dd>A way of making a melody using particular swaras and particular ways of moving between them. Two ragas may even use the same notes but sound different because of how those notes are played.</dd></div>
          <div><dt>Shruti and gamaka</dt><dd>During practice, shruti commonly means the reference pitch you tune to. A gamaka is a movement or ornament in a note, such as a controlled pitch slide or oscillation. You'll learn these after the basics.</dd></div>
        </dl>
      </section>
      <section v-if="activeLesson === 'swaras' && !bansuri" id="families">
        <h2>Seven basic swaras</h2>
        <p>Start by remembering these seven names. Sa is your starting note. Pa has just one form, as does Sa. The other five swaras have different forms, such as R₁ and R₂, which sit at different pitch positions.</p>
        <div class="families">
          <article v-for="family in families" :key="family.syllable" class="family">
            <strong>{{ family.syllable }}</strong>
            <span>{{ family.name }}</span>
            <small>{{ family.count }} {{ family.count === 1 ? 'form' : 'forms' }}</small><ToneButton v-if="family.syllable === 'Sa'" :pitch="riExample[0]" compact /><ToneButton v-else-if="family.syllable === 'Pa'" :pitch="pa" compact />
          </article>
        </div>
        <div class="concept"><b>7</b> basic swaras <span>→</span> <b>16</b> named forms <span>→</span> <b>12</b> distinct pitch positions per octave. Four pairs of names share the same basic pitch position.</div>
      </section>
      <section v-if="activeLesson === 'swaras' && !bansuri" id="pitch-vs-swara" class="panel">
        <h2>Pitch vs. swara: What's the difference?</h2>
        <p><strong>Pitch is how high or low a sound is. A swara is the name we give that note in Carnatic music, based on our starting note (Sa) and the melody we are playing.</strong></p>
        <p>Imagine you blow into your flute and a tuner (an app that tells you what note you are playing) shows {{ exampleRi2.name }}. You have not changed your sound. But if you change which note you call Sa, the name of that swara can change:</p>
        <div class="table-scroll">
          <table>
            <thead><tr><th scope="col">Chosen Sa</th><th scope="col">Sound on flute</th><th scope="col">Distance from Sa</th><th scope="col">Possible swara</th></tr></thead>
            <tbody>
              <tr><td>{{ exampleSa.name }} ({{ exampleSa.frequency.toFixed(2) }} Hz) <ToneButton :pitch="exampleSa" compact /></td><td>{{ exampleRi2.name }} ({{ exampleRi2.frequency.toFixed(2) }} Hz) <ToneButton :pitch="exampleRi2" compact /></td><td>2 semitones</td><td><strong>R₂ or G₁</strong></td></tr>
              <tr><td>{{ exampleRi2.name }} ({{ exampleRi2.frequency.toFixed(2) }} Hz) <ToneButton :pitch="exampleRi2" compact /></td><td>{{ exampleRi2.name }} ({{ exampleRi2.frequency.toFixed(2) }} Hz) <ToneButton :pitch="exampleRi2" compact /></td><td>0 semitones</td><td><strong>S</strong></td></tr>
            </tbody>
          </table>
        </div>
        <h3>Why can R₂ and G₁ be the same pitch?</h3>
        <p>Keep Sa at {{ exampleSa.name }}. In the raga Shankarabharanam, the {{ exampleRi2.name }} pitch <ToneButton :pitch="exampleRi2" compact /> is named R₂ (a form of Ri). In the raga Ganamurti, {{ exampleRi1.name }} <ToneButton :pitch="exampleRi1" compact /> is already used as Ri (R₁), so the {{ exampleRi2.name }} pitch is named G₁ (a form of Ga). It is the same basic pitch but has a different name.</p>
        <p class="fine">You can use the same basic finger position for the two names. When playing a raga, small changes of pitch and expressive movements may differ. The tuner only tells you the pitch; it cannot tell you which raga you are playing.</p>
        <a class="terms-link" href="#swara-reference">Explore the swara reference →</a>
      </section>
      <section v-if="activeLesson === 'swara-reference'" id="reference" class="panel swara-reference">
        <div class="section-header">
          <div>
            <h2>12 pitch positions</h2>
            <p>{{ bansuri?'Seven shuddha notes and five variants give twelve pitch positions.':'All sixteen swara names fit into twelve pitch positions.' }} The notes and frequencies below follow the global Flute Sa setting.</p>
          </div>

        </div>
        <div class="table-scroll reference-table">
          <table>
            <thead><tr><th scope="col">Swara</th><th scope="col">Full name</th><th scope="col">Western note</th><th scope="col" class="numeric">Semitones from Sa</th><th scope="col" class="numeric">Frequency (Hz)</th></tr></thead>
            <tbody>
              <tr v-for="pos in positions" :key="pos.offset" :class="{ 'shared-pitch': pos.entries.length > 1 }">
                <th scope="row"><span v-for="entry in pos.entries" :key="entry.symbol" class="swara-symbol">{{ entry.symbol }}</span></th>
                <td><span v-for="entry in pos.entries" :key="entry.symbol" class="swara-full-name">{{ entry.name }}</span></td>
                <td><span class="pitch-cell">{{ pos.name }} <ToneButton :pitch="pos" compact /></span></td><td class="numeric">{{ pos.offset }}</td><td class="numeric">{{ pos.frequency.toFixed(2) }}</td>
              </tr>
            </tbody>
          </table>
        </div>
        <p class="fine"><template v-if="!bansuri"><span class="shared-key" aria-hidden="true"></span> Shaded rows show two swara names that have the same basic pitch. </template> Upper Sa is {{ upperSa.name }} ({{ upperSa.frequency.toFixed(2) }} Hz) <ToneButton :pitch="upperSa" compact />, one octave above {{ tonicLabel }}.</p>
        <p class="fine">These frequencies match the usual piano and digital tuner settings (A4 = 440 Hz). The exact pitch of a musical note may vary slightly depending on how it is played.</p>
      </section>
      <MyFlute v-if="activeLesson === 'my-flute'" :scale="fluteScale" @use-my-sa="useMySa" />
      <section v-if="activeLesson === 'flute-practice' && bansuri" class="panel">
        <h2>Find your first three notes</h2>
        <p>Count the six main finger holes from the blowing hole. Close three for Sa, two for Re, and one for Ga. Start with a relaxed, directed air stream.</p>
        <div class="flute-examples"><article v-for="card in fingeringCards('bilawal',false,fluteScale).slice(0,3)" :key="card.offset">
          <div class="example-title"><b>{{ card.symbols[0] }}</b><span>{{ card.name }} · {{ card.frequency.toFixed(2) }} Hz</span><ToneButton :pitch="card" compact /></div>
          <div class="flute" role="img" :aria-label="describeFingering(card.holes)"><span class="blow-hole"></span><span v-for="(hole,i) in card.holes" :key="i" class="hole" :class="hole"></span></div><p>{{ describeFingering(card.holes) }}</p>
        </article></div>
        <p>Play Sa into the <a href="#pitch-detector">pitch detector</a> to confirm its octave. Select that Sa in the header. If you have a G♯ bansuri, the tuner may display A♭ (the same pitch).</p>
        <p>Start with <a href="#guided-practice">Steady Sa</a> and a 0.5-second hold if needed. Then practise Sa–Re and Sa–Re–Ga.</p>
      </section>
      <section v-if="activeLesson === 'flute-practice' && !bansuri" id="flute" class="panel">
        <h2>Finding Sa and Ri</h2>
        <p>On many Carnatic bamboo flutes, you can play Sa by covering the first two finger holes nearest your mouth. Lift the second finger to try R₂. Check these notes with a tuner, because your flute may be different.</p>
        <div class="flute-examples">
          <article v-for="(pitch,i) in riExample" :key="pitch.symbol">
            <div class="example-title"><b>{{ pitch.symbol }}</b><span>{{ pitch.name }} · {{ pitch.frequency.toFixed(2) }} Hz</span><ToneButton :pitch="pitch" compact /></div>
            <div class="flute" role="img" :aria-label="['First two holes closed; remaining holes open', 'First hole closed, second partly covered; remaining holes open', 'First hole closed; remaining holes open'][i]">
              <span class="blow-hole"></span><span v-for="hole in 8" :key="hole" class="hole" :class="{ closed: hole === 1 || (hole === 2 && i === 0), partial: hole === 2 && i === 1 }"></span>
            </div>
            <p>{{ ['Typical Sa fingering', 'Gradually uncover the second hole from Sa', 'Typical Ri₂ fingering'][i] }}</p>
          </article>
        </div>
        <div class="legend"><span><i class="legend-hole closed"></i> Closed</span><span><i class="legend-hole partial"></i> Partial</span><span><i class="legend-hole"></i> Open</span></div>
        <p class="fine">The leftmost hole is where you blow, not a hole to cover with a finger. The pictures show a typical eight-hole Carnatic flute. To find R₁, uncover the second hole a little at a time; it may not be exactly halfway. Your blowing and flute shape also affect the sound.</p>
      </section>
      <section v-if="activeLesson === 'flute-practice' && !bansuri" id="practice">
        <h2>Try it on your flute</h2>
        <p><a class="terms-link" href="#pitch-detector">Open the live pitch detector →</a></p>
        <ol class="practice">
          <li><b>Find Sa.</b> Hold a steady sound for a few seconds. Check whether your tuner reads {{ tonicLabel }} <ToneButton :pitch="riExample[0]" compact /> (or a different octave).</li>
          <li><b>Locate Pa.</b> Aim for {{ pa.name }} ({{ pa.frequency.toFixed(2) }} Hz) <ToneButton :pitch="pa" compact />, seven semitones above Sa.</li>
          <li><b>Find two Ri variants.</b> Move gradually from {{ riExample[0].name }} <ToneButton :pitch="riExample[0]" compact /> to {{ riExample[2].name }} <ToneButton :pitch="riExample[2]" compact /> and aim for {{ riExample[1].name }} <ToneButton :pitch="riExample[1]" compact /> between them.</li>
        </ol>
        <p class="fine">You are ready for the next lesson when you can explain the difference between a swara and its pitch position, and identify Sa and at least one Ri on your flute.</p>
      </section>
      <FingeringChart v-if="activeLesson === 'fingering-chart'" :scale="fluteScale" :key="instrument+selectedScale" :bansuri="bansuri" @change="stopTone" />
      <PracticeProgress v-if="activeLesson === 'progress'" :scale="fluteScale" :key="instrument+selectedScale" :bansuri="bansuri" />
      <FreePracticeRecorder v-if="activeLesson === 'free-practice'" @start="stopTone" />
      <LongNotePractice v-if="activeLesson === 'long-note'" :scale="fluteScale" :key="instrument+'long-note-'+selectedScale" :bansuri="bansuri" @start="stopTone" />
      <GuidedPractice v-if="activeLesson === 'guided-practice'" :scale="fluteScale" :key="instrument+'guided-'+selectedScale" :bansuri="bansuri" @change="stopTone" />
      <GuidedPractice v-if="activeLesson === 'sarali-varisai'" :scale="fluteScale" :key="'sarali-'+selectedScale" course="sarali" @change="stopTone" />
      <PitchDetector v-if="activeLesson === 'pitch-detector'"  :tonic="tonic" :octave="octave" :key="instrument+selectedScale" :bansuri="bansuri" />
      <nav class="lesson-pagination" aria-label="Continue learning">
        <a v-if="previousLesson" class="lesson-back" :href="'#' + previousLesson.id"><span>← Previous</span><strong>{{ previousLesson.title }}</strong></a>
        <span v-else></span>
        <a v-if="nextLesson" class="lesson-forward" :href="'#' + nextLesson.id"><span>Next lesson →</span><strong>{{ nextLesson.title }}</strong></a>
        <a v-else class="lesson-forward" href="#swara-reference"><span>Review</span><strong>Swara reference</strong></a>
      </nav>
      <footer>
        <details v-if="bansuri"><summary>Sources and further reading</summary><ul><li><a href="https://www.anubodh.com/fingering-charts.php" target="_blank" rel="noopener noreferrer">Anubodh — Bansuri fingering chart</a></li></ul></details><details v-else><summary>Sources and further reading</summary>
        <ul>
          <li><a href="https://eescholars.iitm.ac.in/sites/default/files/eethesis/ee12b110.pdf#page=11" target="_blank" rel="noopener noreferrer">IIT Madras — Introduction to Carnatic music concepts (section 1.2)</a></li>
          <li><a href="https://karnatica.com/en/about/melakarta/swaras" target="_blank" rel="noopener noreferrer">Karnatica — Swaras and swarasthanas</a></li>
          <li><a href="https://research-repository.griffith.edu.au/server/api/core/bitstreams/2dbb8cb8-93b3-432b-a192-d89cf8257ac5/content#page=110" target="_blank" rel="noopener noreferrer">Charulatha Mani — Karnatik pitch positions, Table 4.1</a></li>
          <li><a href="https://melakarta.nathanielschool.com/learn/raga/3" target="_blank" rel="noopener noreferrer">Nathaniel School of Music — Ganamurti (Melakarta 3)</a></li>
          <li><a href="https://breathemusicacademy.com/wp-content/uploads/2025/01/Getting-started-on-Carnatic-Flute-Blowing-and-basic-exercises.pdf#page=6" target="_blank" rel="noopener noreferrer">Breathe Music Academy — Sa and Ri fingering</a></li>
        </ul>
        </details>
        <p class="fine build-version">Build: <a v-if="buildCommit !== 'local'" :href="'https://github.com/plasmon360/carnatic-flute-companion/commit/' + buildCommit" target="_blank" rel="noopener noreferrer" :title="buildCommit">{{ buildCommit.slice(0, 8) }}</a><span v-else>local</span> · <a href="./version.txt">Full commit ID</a></p>
      </footer>
    </main>
  </div>
</template>

<style scoped>
.header-settings{display:flex;align-items:center;gap:10px;flex-wrap:wrap;justify-content:flex-end}.instrument-picker{display:flex;align-items:center;gap:6px;font-size:13px;font-weight:600;color:var(--muted)}.instrument-picker select{font:inherit;color:#203c39;background:white;border:1px solid #c9d9d4;border-radius:5px;padding:7px}
.global-mic{font:inherit;font-size:13px;font-weight:650;color:white;background:var(--teal);border:1px solid var(--teal);border-radius:6px;padding:8px 11px;white-space:nowrap;cursor:pointer}.global-mic.mic-on{background:#e1f2eb;color:#17634f;border-color:#9fcbbb}
@media(max-width:1100px){.header-settings{gap:6px}.global-mic{padding:7px 8px}.header-settings .global-scale>span{display:none}}
@media(max-width:880px){.topbar{flex-wrap:wrap;height:auto;min-height:74px;padding-block:8px}.header-settings{gap:6px}}
@media(min-width:761px) and (max-width:880px){.sidebar{top:106px;height:calc(100vh - 106px)}}
@media(max-width:650px){.topbar{flex-wrap:wrap}.header-settings{width:100%;justify-content:flex-start;gap:6px}.instrument-picker{font-size:11px}}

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
.lesson-nav { display: flex; flex-direction: column; gap: 8px; margin-top: 16px; }
.lesson-nav a { display: flex; align-items: flex-start; gap: 10px; border: 1px solid transparent; padding: 12px 10px; }
.lesson-nav a.current { border-color: #c4ded7; }
.lesson-number { flex-shrink: 0; width: 24px; height: 24px; border: 1px solid #d2dfdc; border-radius: 50%; display: grid; place-items: center; font-size: 12px; font-weight: 650; }
.lesson-nav a.current .lesson-number { background: var(--teal); color: white; border-color: var(--teal); }
.lesson-nav-copy { display: flex; flex-direction: column; gap: 4px; }
.lesson-nav-copy strong { font-size: 14px; line-height: 1.35; }
.lesson-nav-copy small { font-size: 11px; color: var(--muted); line-height: 1.4; font-weight: 400; }
.sound-example { display: grid; grid-template-columns: 1fr minmax(72px, 1fr) 1fr; align-items: center; background: var(--pale); border: 1px solid #d8e7e3; border-radius: 12px; padding: 22px 16px; text-align: center; gap: 10px; }
.sound-example > div { display: grid; gap: 6px; font-size: 13px; color: var(--muted); }
.sound-example strong { color: var(--teal); font-size: 34px; line-height: 1.1; }
.sound-arrow span:last-child { font-size: 28px; color: var(--teal); }
.lesson-pagination { border-top: 1px solid var(--line); padding-top: 20px; margin: 34px 0; display: grid; grid-template-columns: 1fr 1fr; gap: 16px; align-items: stretch; }
.lesson-pagination a { display: flex; flex-direction: column; gap: 5px; text-decoration: none; padding: 14px 16px; border-radius: 8px; border: 1px solid var(--line); color: var(--teal); font-size: 15px; }
.lesson-pagination a span { font-size: 12px; font-weight: 500; }
.lesson-pagination a:hover { background: var(--pale); }
.lesson-pagination .lesson-forward { background: var(--teal); color: white; border-color: var(--teal); text-align: right; }
.lesson-pagination .lesson-forward:hover { background: #11564e; }
footer summary { cursor: pointer; font-size: 14px; color: var(--muted); }
#lesson-title:focus { outline: none; }
@media (max-width: 760px) {
  .lesson-nav { display: grid !important; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 6px !important; margin-top: 0 !important; }
  .sidebar .lesson-nav a { display: flex; align-items: center; white-space: normal; padding: 9px 7px; }
  .lesson-nav-copy strong { font-size: 12px; }
  .lesson-nav-copy small { display: none; }
  .lesson-pagination { gap: 8px; }
  .lesson-pagination a { padding: 12px 10px; font-size: 13px; }
}
.audio-controls {
  display: flex; gap: 12px; flex-wrap: wrap; align-items: center; justify-content: space-between;
  border: 1px solid var(--line); border-radius: 8px; padding: 10px 14px; margin: 0 0 26px;
  font-size: 13px;
}
.audio-settings { display: flex; align-items: center; flex-wrap: wrap; gap: 15px; }
.audio-settings label { display: flex; align-items: center; gap: 6px; color: var(--muted); font-weight: 600; }
.audio-settings select { font: inherit; color: inherit; border: 1px solid var(--line); border-radius: 5px; background: white; padding: 5px 7px; }
.volume-setting input { width: 84px; accent-color: var(--teal); }
.audio-hint { margin: 0; color: var(--muted); font-size: 12px; }
.audio-now { display: flex; align-items: center; gap: 9px; color: var(--teal); font-weight: 650; }
.audio-now button { background: white; color: var(--teal); border: 1px solid #bcd8d0; padding: 5px 8px; border-radius: 5px; cursor: pointer; }
.audio-error { font-size: 13px; color: #a52b23; }
.pitch-cell { display: inline-flex; align-items: center; gap: 4px; white-space: nowrap; }
.sound-example .tone-button { margin-top: 4px; }
@media (max-width: 600px) {
  .audio-controls { padding: 9px 10px; gap: 6px; }
  .audio-settings { gap: 9px; }
  .volume-setting input { width: 65px; }
}

.chart-page { max-width: none; align-self: start; margin: 0 auto; padding: 16px 24px 36px; display: grid; grid-template-columns: minmax(0,1fr) auto; align-items: center; column-gap: 12px; }
.chart-page > * { grid-column: 1/-1; }
.chart-page > .intro { grid-column: 1; margin: 0 0 12px; }
.chart-page .intro h1 { font-size: 28px; line-height: 1.2; letter-spacing: -.8px; margin: 0; }
.chart-page > .audio-controls { grid-column: 2; justify-content: flex-end; border: 0; padding: 0; margin: 0 0 12px; gap: 8px; background: transparent; }
.chart-page .audio-settings { gap: 10px; }
.chart-page .audio-settings select { padding: 4px 6px; }
.chart-page .volume-setting input { width: 65px; }
.chart-page .lesson-pagination { margin: 14px 0; }
@media (max-width: 900px) {
  .chart-page { padding: 14px 16px 30px; grid-template-columns: 1fr; }
  .chart-page > .intro, .chart-page > .audio-controls { grid-column: 1; }
  .chart-page > .audio-controls { justify-content: flex-start; }
}
</style>
