import { test } from 'node:test'
import assert from 'node:assert/strict'
import { fingeringCards, describeFingering } from '../src/fingeringChart.ts'

test('all twelve pitches display F5 through E6 and eight holes each', () => {
  const cards = fingeringCards('all')
  assert.equal(cards.length, 12)
  assert.deepEqual(cards.map(c => c.offset), Array.from({length:12}, (_,i)=>i))
  assert.equal(cards[0].name, 'F5')
  assert.equal(cards[11].name, 'E6')
  assert.ok(cards.every(c => c.holes.length === 8))
  assert.deepEqual(cards[2].symbols, ['R₂','G₁'])
  assert.equal(cards[0].frequency.toFixed(2), '698.46')
  assert.equal(cards[1].frequency.toFixed(2), '739.99')
})
test('raga filters use correct swara names, not aliases outside the scale', () => {
  const shankara = fingeringCards('shankarabharanam')
  const maya = fingeringCards('mayamalavagowla')
  assert.deepEqual(shankara.map(c=>c.offset), [0,2,4,5,7,9,11])
  assert.deepEqual(shankara.flatMap(c=>c.symbols), ['S','R₂','G₃','M₁','P','D₂','N₃'])
  assert.deepEqual(maya.map(c=>c.offset), [0,1,4,5,7,8,11])
  assert.deepEqual(maya.flatMap(c=>c.symbols), ['S','R₁','G₃','M₁','P','D₁','N₃'])
})
test('upper Sa is optional and uses the same finger pattern at double frequency', () => {
  const cards = fingeringCards('all', true)
  assert.equal(cards.length,13)
  assert.equal(cards[12].name,'F6')
  assert.equal(cards[12].frequency,cards[0].frequency*2)
  assert.deepEqual(cards[12].holes,cards[0].holes)
  assert.equal(fingeringCards('mayamalavagowla', true).length,8)
})
test('reported patterns and partial holes are represented consistently', () => {
  const cards = fingeringCards('all')
  assert.deepEqual(cards.filter(c=>c.reported).map(c=>c.offset), [0,2])
  assert.deepEqual(cards[0].holes.slice(0,3), ['closed','closed','open'])
  assert.equal(cards[1].holes[1], 'partial')
  assert.equal(cards[3].holes[0], 'partial')
  assert.equal(cards[6].holes[5], 'partial')
  assert.equal(cards[8].holes[4], 'partial')
  assert.equal(cards[11].holes[2], 'partial')
  assert.equal(describeFingering(cards[1].holes),'Close hole 1. Partly cover hole 2. Leave the rest open.')
})

import { matchFingeringPitch } from '../src/fingeringChart.ts'
import { detectPitch } from '../src/pitchDetector.ts'

test('detected note activates exactly its full-octave card and reports cents', () => {
  for (const card of fingeringCards('all', true)) {
    for (const cents of [-25, -10, 0, 10, 25]) {
      const match = matchFingeringPitch(card.frequency * 2 ** (cents / 1200), 'all', true)!
      assert.equal(match.card?.offset, card.offset)
      assert.equal(match.status, 'matched')
      assert.ok(Math.abs(match.cents - cents) < 1e-8)
      assert.equal(match.inTune, Math.abs(cents) <= 15)
      assert.equal(match.tuning, Math.abs(cents) <= 15 ? 'In tune' : cents < 0 ? 'Flat' : 'Sharp')
    }
  }
})
test('filtered notes and wrong octaves never activate the wrong card', () => {
  const cards = fingeringCards('all', true)
  assert.equal(matchFingeringPitch(cards[2].frequency,'mayamalavagowla',false)?.status, 'outside-scale')
  assert.equal(matchFingeringPitch(cards[2].frequency,'mayamalavagowla',false)?.card, undefined)
  assert.deepEqual(matchFingeringPitch(cards[2].frequency,'shankarabharanam',false)?.card?.symbols, ['R₂'])
  assert.equal(matchFingeringPitch(cards[12].frequency,'all',false)?.status, 'upper-hidden')
  assert.equal(matchFingeringPitch(cards[0].frequency/2,'all',true)?.status, 'outside-register')
  assert.equal(matchFingeringPitch(null,'all',false), null)
  assert.equal(matchFingeringPitch(NaN,'all',false), null)
})
test('synthetic flute tones flow through pitch detection to the correct card', () => {
  for (const card of fingeringCards('all', true)) {
    const samples = Float32Array.from({length:8192}, (_,i) => {
      const phase = 2 * Math.PI * card.frequency * i / 48000
      return 0.15 * Math.sin(phase) + 0.04 * Math.sin(2*phase) + 0.02 * Math.sin(3*phase)
    })
    const estimate = detectPitch(samples,48000)
    assert.ok(estimate, card.name)
    const match = matchFingeringPitch(estimate.frequency,'all',true)!
    assert.equal(match.card?.offset, card.offset, card.name)
    assert.ok(match.inTune, card.name)
  }
})
