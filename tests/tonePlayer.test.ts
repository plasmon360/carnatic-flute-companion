import { test } from 'node:test'
import assert from 'node:assert/strict'
import { TonePlayer, createToneControls, type ToneSound } from '../src/tonePlayer.ts'
import { ref } from 'vue'

function makeContext() {
  const oscillators: any[] = []
  const gains: any[] = []
  const param = () => ({
    value: 0,
    calls: [] as [string, number, number][],
    setValueAtTime(value: number, time: number) { this.value = value; this.calls.push(['set', value, time]) },
    linearRampToValueAtTime(value: number, time: number) { this.calls.push(['ramp', value, time]) },
    cancelScheduledValues() {},
  })
  const context = {
    currentTime: 1,
    state: 'running',
    destination: {},
    createGain() {
      const node = { gain: param(), connect() {}, disconnect() {} }
      gains.push(node)
      return node
    },
    createOscillator() {
      const node = {
        frequency: param(),
        type: '',
        wave: undefined as unknown,
        starts: [] as number[],
        stops: [] as number[],
        onended: () => {},
        connect() {}, disconnect() {},
        setPeriodicWave(wave: unknown) { this.wave = wave },
        start(time: number) { this.starts.push(time) },
        stop(time: number) { this.stops.push(time) },
      }
      oscillators.push(node)
      return node
    },
    createPeriodicWave(real: Float32Array, imag: Float32Array) { return { real, imag } },
  }
  return { context, oscillators, gains }
}

test('player creates a single sine oscillator at the requested frequency', async () => {
  const fake = makeContext()
  const player = new TonePlayer(() => fake.context as unknown as AudioContext)
  let ended = 0
  await player.play(392, 'pure', 0.5, () => ended++)
  assert.equal(fake.oscillators.length, 1)
  assert.equal(fake.oscillators[0].type, 'sine')
  assert.equal(fake.oscillators[0].frequency.value, 392)
  assert.equal(fake.oscillators[0].starts.length, 1)
  assert.ok(fake.gains[0].gain.calls.some((call: any[]) => call[0] === 'ramp' && call[1] === 0.09))
  fake.oscillators[0].onended()
  assert.equal(ended, 1)
})

test('new note replaces previous note and flute mode uses a periodic wave', async () => {
  const fake = makeContext()
  const player = new TonePlayer(() => fake.context as unknown as AudioContext)
  let firstEnded = 0
  let secondEnded = 0
  await player.play(349.23, 'pure', 0.5, () => firstEnded++)
  await player.play(392, 'flute', 0.5, () => secondEnded++)
  assert.equal(fake.oscillators.length, 2)
  assert.equal(fake.oscillators[0].stops.length, 2)
  assert.ok(fake.oscillators[1].wave)
  fake.oscillators[0].onended()
  assert.equal(firstEnded, 0)
  fake.oscillators[1].onended()
  assert.equal(secondEnded, 1)
})

test('stopping a note suppresses its callback and invalid frequencies fail', async () => {
  const fake = makeContext()
  const player = new TonePlayer(() => fake.context as unknown as AudioContext)
  let ended = 0
  await player.play(440, 'pure', 0.5, () => ended++)
  player.stop()
  fake.oscillators[0].onended()
  assert.equal(ended, 0)
  await assert.rejects(player.play(-1, 'pure', 0.5, () => {}), RangeError)
})

test('stop cancels a pending browser resume', async () => {
  const fake = makeContext()
  let resume: () => void = () => {}
  fake.context.state = 'suspended'
  const context = Object.assign(fake.context, {
    resume: () => new Promise<void>(resolve => { resume = () => { fake.context.state = 'running'; resolve() } }),
  })
  const player = new TonePlayer(() => context as unknown as AudioContext)
  const request = player.play(392, 'pure', 0.5, () => {})
  player.stop()
  resume()
  await request
  assert.equal(fake.oscillators.length, 0)
})

test('replacement starts only after previous voice release, including rapid clicks', async () => {
  const fake = makeContext()
  const player = new TonePlayer(() => fake.context as unknown as AudioContext)
  await player.play(698.46, 'pure', 0.5, () => {})
  fake.context.currentTime = 1.2
  await player.play(698.46, 'pure', 0.5, () => {})
  const firstStop = fake.oscillators[0].stops.at(-1)
  assert.ok(firstStop > fake.context.currentTime)
  assert.equal(fake.oscillators[1].starts[0], firstStop)
  fake.context.currentTime = 1.21
  await player.play(783.99, 'pure', 0.5, () => {})
  assert.ok(fake.oscillators[1].stops.at(-1) < fake.oscillators[1].starts[0])
  assert.equal(fake.oscillators[2].starts[0], firstStop)
})

test('duplicate pitch controls have independent identity and only the clicked control is active', async () => {
  const fake = makeContext()
  const controls = createToneControls(new TonePlayer(() => fake.context as unknown as AudioContext), ref<ToneSound>('pure'), ref(60))
  const first = Symbol(), second = Symbol()
  const pitch = { name: 'F5', frequency: 698.46 }
  await controls.toggle(pitch, first)
  assert.equal(controls.playing.value, first)
  await controls.toggle(pitch, second)
  assert.equal(controls.playing.value, second)
  assert.equal(fake.oscillators.length, 2)
  fake.oscillators[0].onended()
  assert.equal(controls.playing.value, second)
  await controls.toggle(pitch, second)
  assert.equal(controls.playing.value, null)
  assert.equal(controls.playingName.value, '')
  assert.equal(fake.oscillators.length, 2)
  await controls.toggle(pitch, first)
  fake.oscillators[2].onended()
  assert.equal(controls.playing.value, null)
})

test('exercise playback advances in order, including repeated pitches, and finishes', async () => {
  const fake = makeContext()
  const controls = createToneControls(new TonePlayer(() => fake.context as unknown as AudioContext), ref<ToneSound>('pure'), ref(60))
  const button = Symbol()
  const pitches = [698.46,783.99,880,698.46].map(frequency => ({ name: String(frequency), frequency }))
  controls.playSequence(pitches, button)
  for (let i=0;i<pitches.length;i++) {
    assert.equal(controls.sequenceIndex.value,i)
    assert.equal(controls.playing.value,button)
    assert.equal(fake.oscillators[i].frequency.value,pitches[i].frequency)
    assert.equal(fake.oscillators.length,i+1)
    fake.context.currentTime += 1.01
    fake.oscillators[i].onended()
  }
  assert.equal(controls.playing.value,null)
  assert.equal(controls.sequenceIndex.value,null)
})
test('stopping a sequence or selecting a single note prevents stale advancement', async () => {
  const fake = makeContext()
  const controls = createToneControls(new TonePlayer(() => fake.context as unknown as AudioContext), ref<ToneSound>('pure'), ref(60))
  const button = Symbol(), single = Symbol()
  const pitch = { name: 'Sa', frequency: 698.46 }
  controls.playSequence([pitch,pitch],button)
  controls.playSequence([pitch,pitch],button)
  fake.oscillators[0].onended()
  assert.equal(fake.oscillators.length,1)
  assert.equal(controls.sequenceIndex.value,null)
  controls.playSequence([pitch,pitch],button)
  await controls.toggle(pitch,single)
  fake.oscillators[1].onended()
  assert.equal(fake.oscillators.length,3)
  assert.equal(controls.playing.value,single)
  assert.equal(controls.sequenceIndex.value,null)
})

test('sequence playback honors held-note durations and selected speed',()=>{
  const fake=makeContext()
  const controls=createToneControls(new TonePlayer(()=>fake.context as unknown as AudioContext),ref<ToneSound>('pure'),ref(60))
  const pitch={name:'Sa',frequency:698.46}
  controls.playSequence([pitch,pitch],Symbol(),[2,.25])
  const first=fake.oscillators[0]
  assert.ok(Math.abs(first.stops[0]-first.starts[0]-2.01)<.0001)
  fake.context.currentTime=first.stops[0]
  first.onended()
  const second=fake.oscillators[1]
  assert.ok(Math.abs(second.stops[0]-second.starts[0]-.26)<.0001)
})
