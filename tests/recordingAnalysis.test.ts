import test from 'node:test'
import assert from 'node:assert/strict'
import { analyzeMono, powerSpectrum, tonalMetrics, targetAt, summarizeGuidedTone } from '../src/recordingAnalysis.ts'
test('FFT identifies a known frequency bin',()=>{
  const n=4096,signal=Float32Array.from({length:n},(_,i)=>Math.sin(2*Math.PI*70*i/n))
  const spectrum=powerSpectrum(signal)
  assert.equal(spectrum.indexOf(Math.max(...spectrum)),70)
})
test('spectral noise metric increases for nonharmonic high frequencies',()=>{
  const spectrum=new Float32Array(801);spectrum[44]=1;spectrum[88]=0.2
  const clean=tonalMetrics(spectrum,10,440)
  spectrum[371]=0.3;spectrum[513]=0.1
  const noisy=tonalMetrics(spectrum,10,440)
  assert.equal(clean.hiss,0)
  assert.ok(noisy.hiss!>20)
  assert.ok(noisy.hnr!<clean.hnr!)
  assert.equal(tonalMetrics(spectrum,10,null).hiss,null)
})
test('offline pitch and waveform describe a steady tone',async()=>{
  const rate=24000,data=Float32Array.from({length:rate},(_,i)=>0.25*Math.sin(2*Math.PI*440*i/rate))
  const a=await analyzeMono(data,rate)
  assert.equal(a.duration,1)
  assert.ok(a.pitchCoverage>80)
  assert.ok(a.frames.some(f=>f.frequency!==null&&Math.abs(f.frequency-440)<2))
  assert.ok(a.hiss!<1)
  assert.ok(a.waveform.length>100)
})
test('silence has no invented harmonic/noise measurements',async()=>{
  const a=await analyzeMono(new Float32Array(12000),12000)
  assert.equal(a.pitchCoverage,0);assert.equal(a.hnr,null);assert.equal(a.hiss,null)
})
test('expected target is self-paced, not assumed from metronome',()=>{
  const targets=[{at:0,frequency:415,label:'Sa'},{at:3.7,frequency:466,label:'Re'}]
  assert.equal(targetAt(targets,3.6)?.label,'Sa')
  assert.equal(targetAt(targets,3.7)?.label,'Re')
})

test('guided note tone summaries ignore off-target noise measurements',()=>{
  const frames=[{at:1,frequency:440,hnr:20,hiss:1,spectrum:new Float32Array()},{at:2,frequency:880,hnr:0,hiss:50,spectrum:new Float32Array()}]
  const summary=summarizeGuidedTone(frames,[{at:0,frequency:440,label:'Sa'}],25)[0]
  assert.equal(summary.accuracy,50);assert.equal(summary.hnr,20);assert.equal(summary.hiss,1)
})
