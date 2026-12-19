import test from 'node:test'
import assert from 'node:assert/strict'
import { families, namesAt, noteAt, swaras } from '../src/swaras.ts'

test('seven families, sixteen names, twelve distinct positions', () => {
  assert.equal(families.length, 7)
  assert.equal(families.reduce((sum, family) => sum + family.count, 0), 16)
  assert.equal(swaras.length, 16)
  assert.equal(new Set(swaras.map(s => s.offset)).size, 12)
})
test('the four shared pitch pairs and upper Sa', () => {
  assert.deepEqual(namesAt(2), ['R₂','G₁'])
  assert.deepEqual(namesAt(3), ['R₃','G₂'])
  assert.deepEqual(namesAt(9), ['D₂','N₁'])
  assert.deepEqual(namesAt(10), ['D₃','N₂'])
  assert.deepEqual(namesAt(12), ['S′'])
})
test('F tonic and Ri variants', () => {
  assert.equal(noteAt(5,4,0).name, 'F4')
  assert.equal(noteAt(5,4,1).name, 'F♯4')
  assert.equal(noteAt(5,4,2).name, 'G4')
  assert.equal(noteAt(5,4,7).name, 'C5')
  assert.equal(noteAt(5,4,12).name, 'F5')
  assert.equal(noteAt(5,4,0).frequency.toFixed(2), '349.23')
  assert.equal(noteAt(5,4,1).frequency.toFixed(2), '369.99')
})
test('octave ratio and transposition', () => {
  for (let tonic = 0; tonic < 12; tonic++) {
    assert.ok(Math.abs(noteAt(tonic,3,12).frequency / noteAt(tonic,3,0).frequency - 2) < 1e-12)
    assert.equal(noteAt(tonic,3,12).name, noteAt(tonic,4,0).name)
  }
  assert.equal(noteAt(9,4,0).frequency, 440)
})
