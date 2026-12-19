import { test } from 'node:test'
import assert from 'node:assert/strict'
import { myFlute, fluteMeasurements, fluteComparison, effectiveLengthCm, idealFrequency } from '../src/fluteAcoustics.ts'

test('personal flute dimensions are converted correctly and F5 is selected', () => {
  assert.equal(myFlute.octave, 5)
  assert.deepEqual(fluteMeasurements.map(m => m.cm.toFixed(2)), ['41.91', '20.32', '1.27'])
  assert.equal(fluteComparison[2].name, 'F5')
  assert.equal(fluteComparison[2].frequency.toFixed(2), '698.46')
})

test('open pipe length and frequency calculations use consistent units', () => {
  assert.equal(effectiveLengthCm(fluteComparison[1].frequency).toFixed(2), '49.11')
  assert.equal(effectiveLengthCm(fluteComparison[2].frequency).toFixed(2), '24.55')
  assert.equal(idealFrequency(20.32).toFixed(1), '844.0')
  assert.ok(Math.abs(idealFrequency(effectiveLengthCm(698.456)) - 698.456) < 1e-9)
  assert.equal(fluteComparison[1].length / fluteComparison[2].length, 2)
})
