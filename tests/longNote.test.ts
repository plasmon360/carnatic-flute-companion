import test from 'node:test'
import assert from 'node:assert/strict'
import { summarizeLongNote } from '../src/longNote.ts'

test('steady but flat note separates pitch accuracy from stability', () => {
  const samples = Array.from({length:10}, (_,i)=>({at:i*100,cents:-20,dbfs:-25}))
  const s=summarizeLongNote(samples,1000)
  assert.equal(s.pitchMeanCents,-20)
  assert.equal(s.pitchSdCents,0)
  assert.equal(s.levelSdDb,0)
  assert.equal(s.inTunePercent,100)
  assert.equal(s.longestInTuneMs,1000)
})
test('pitch and amplitude deviations are measured independently', () => {
  const s=summarizeLongNote([{at:0,cents:-40,dbfs:-30},{at:100,cents:40,dbfs:-10}],200)
  assert.equal(s.pitchMeanCents,0)
  assert.equal(s.pitchSdCents,40)
  assert.equal(s.levelSdDb,10)
  assert.equal(s.inTunePercent,0)
})
test('silent frames break the hold and are excluded from voiced variation', () => {
  const s=summarizeLongNote([{at:0,cents:3,dbfs:-20},{at:100,cents:null,dbfs:-70},{at:200,cents:3,dbfs:-20}],300)
  assert.equal(s.voicedMs,200)
  assert.equal(s.longestInTuneMs,100)
  assert.equal(s.levelSdDb,0)
})
test('a stalled browser callback cannot falsely count as continuous coverage', () => {
  const s=summarizeLongNote([{at:0,cents:0,dbfs:-20},{at:1000,cents:0,dbfs:-20}],1100)
  assert.equal(s.voicedMs,350)
  assert.equal(s.longestInTuneMs,250)
})
test('no detected pitch has no invented variation or average', ()=>{
  const s=summarizeLongNote([{at:0,cents:null,dbfs:-85}],100)
  assert.equal(s.pitchMeanCents,null)
  assert.equal(s.pitchSdCents,null)
  assert.equal(s.levelSdDb,null)
  assert.equal(s.voicedPercent,0)
})
