import { test } from 'node:test'
import assert from 'node:assert/strict'
import { TonePlayer } from '../src/tonePlayer.ts'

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
