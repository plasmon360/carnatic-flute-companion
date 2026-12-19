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
