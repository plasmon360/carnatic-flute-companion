import { test } from 'node:test'
import assert from 'node:assert/strict'
import { detectPitch, describePitch, createPitchTracker } from '../src/pitchDetector.ts'

function waveform(frequency: number, sampleRate: number, harmonics = false) {
  return Float32Array.from({ length: 4096 }, (_, i) => {
    const phase = 2 * Math.PI * frequency * i / sampleRate
    return 0.16 * Math.sin(phase) + (harmonics ? 0.07 * Math.sin(2 * phase) + 0.04 * Math.sin(3 * phase) : 0)
  })
}

test('steady flute-like notes are detected at common browser sample rates', () => {
  for (const rate of [44100, 48000]) {
    for (const freq of [130.81, 349.228, 392, 698.456, 1396.91]) {
      const result = detectPitch(waveform(freq, rate, true), rate)
      assert.ok(result, `no estimate for ${freq} at ${rate}`)
      assert.ok(Math.abs(1200 * Math.log2(result.frequency / freq)) < 3)
    }
  }
})

test('silence, constant DC, very quiet samples and broadband noise are rejected', () => {
  assert.equal(detectPitch(new Float32Array(4096), 48000), null)
  assert.equal(detectPitch(new Float32Array(4096).fill(0.1), 48000), null)
  assert.equal(detectPitch(Float32Array.from(waveform(440, 48000), x => x * 0.001), 48000), null)
  let seed = 123456789
  const noise = Float32Array.from({ length: 4096 }, () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    return (seed / 4294967296 - 0.5) * 0.4
  })
  assert.equal(detectPitch(noise, 48000), null)
})

test('G4 with F4 Sa identifies R2 and G1; new Sa changes interpretation', () => {
  const fTonic = describePitch(392, 5, 4)!
  assert.equal(fTonic.nearest.name, 'G4')
  assert.deepEqual(fTonic.possibleSwaras.map(s => s.symbol), ['R₂', 'G₁'])
  assert.equal(fTonic.registerName, 'Middle')
  assert.ok(Math.abs(fTonic.cents) < 0.1)
  assert.deepEqual(describePitch(392, 7, 4)!.possibleSwaras.map(s => s.symbol), ['S'])
})

test('upper and lower register use selected Sa, not Western octave boundaries', () => {
  assert.equal(describePitch(698.456, 5, 4)!.registerName, 'Upper')
  assert.equal(describePitch(174.614, 5, 4)!.registerName, 'Lower')
  assert.equal(describePitch(523.251, 5, 4)!.registerName, 'Middle')
  assert.deepEqual(describePitch(523.251, 5, 4)!.possibleSwaras.map(s => s.symbol), ['P'])
})

test('cents are signed and nearest reference is correctly chosen', () => {
  const sharp = describePitch(440 * 2 ** (20 / 1200), 5, 4)!
  assert.equal(sharp.nearest.name, 'A4')
  assert.ok(Math.abs(sharp.cents - 20) < 0.001)
  const flat = describePitch(440 * 2 ** (-20 / 1200), 5, 4)!
  assert.ok(Math.abs(flat.cents + 20) < 0.001)
  assert.equal(describePitch(0, 5, 4), null)
})

function harmonicSignal(frequency: number, sampleRate: number, fundamental: number, second: number, third = 0, noise = 0, length = 4096, initialSeed = 739391) {
  let seed = initialSeed
  return Float32Array.from({ length }, (_, i) => {
    const phase = 2 * Math.PI * frequency * i / sampleRate
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    return fundamental * Math.sin(phase) + second * Math.sin(2 * phase + 0.4) + third * Math.sin(3 * phase + 0.8) + noise * (seed / 4294967296 - 0.5)
  })
}

test('a stronger second harmonic does not make a true F4 read as F5', () => {
  for (const rate of [44100, 48000]) {
    for (const [base, fundamental, second, third, noise] of [
      [349.228, 0.025, 0.25, 0.008, 0],
      [349.228, 0.008, 0.25, 0.002, 0],
      [392, 0.012, 0.22, 0.006, 0.01],
      [261.626, 0, 0.23, 0.025, 0.004],
    ]) {
      const result = detectPitch(harmonicSignal(base, rate, fundamental, second, third, noise), rate)
      assert.ok(result, `no estimate for ${base}`)
      assert.ok(Math.abs(1200 * Math.log2(result.frequency / base)) < 6, `expected ${base}, got ${result.frequency}`)
    }
  }
})

test('a genuine high note stays high when there is no evidence of a lower fundamental', () => {
  for (const rate of [44100, 48000]) {
    for (const freq of [349.228, 698.456, 783.991, 1396.91]) {
      for (const signal of [waveform(freq, rate), harmonicSignal(freq, rate, 0.18, 0.07, 0.03, 0.008)]) {
        const result = detectPitch(signal, rate)
        assert.ok(result)
        assert.ok(Math.abs(1200 * Math.log2(result.frequency / freq)) < 6, `expected ${freq}, got ${result.frequency}`)
      }
    }
  }
})

test('weak fundamentals with breath noise are found using the longer microphone window', () => {
  for (const rate of [44100, 48000]) {
    for (const seed of [13, 217, 98765]) {
      const result = detectPitch(harmonicSignal(349.228, rate, 0.0015, 0.25, 0, 0.006, 8192, seed), rate)
      assert.ok(result)
      assert.ok(Math.abs(1200 * Math.log2(result.frequency / 349.228)) < 6, `weak fundamental: got ${result.frequency}`)
    }
  }
})

test('no false octave shift for noisy genuine high notes with longer windows', () => {
  for (const rate of [44100, 48000]) {
    for (const freq of [349.228, 698.456, 783.991, 1396.91]) {
      for (const noise of [0, 0.008, 0.04]) {
        const result = detectPitch(harmonicSignal(freq, rate, 0.18, 0.07, 0.03, noise, 8192), rate)
        assert.ok(result)
        assert.ok(Math.abs(1200 * Math.log2(result.frequency / freq)) < 6, `genuine note: expected ${freq}, got ${result.frequency}`)
      }
    }
  }
})


test('upper Pa and Dha stay high when the prior register and current upper resonance agree',()=>{
  for(const rate of [44100,48000,12000])for(const base of [311.127,349.228]){
    const length=Math.round(rate*.17)
    const upper=harmonicSignal(base*2,rate,.25,.02,.015,.003,length)
    const ambiguous=harmonicSignal(base,rate,.014,.25,.004,.006,length)
    const tracker=createPitchTracker()
    assert.ok(Math.abs(tracker.sample(upper,rate,0)!.frequency/base/2-1)<.01)
    assert.ok(Math.abs(detectPitch(ambiguous,rate)!.frequency/base-1)<.01)
    const estimate=tracker.sample(ambiguous,rate,.1)!
    assert.ok(Math.abs(estimate.frequency/base/2-1)<.01)
    assert.equal(estimate.octaveAdjusted,true)
  }
})

test('clear lower notes and actual octave jumps still register, including after silence',()=>{
  const rate=48000,base=311.127,tracker=createPitchTracker()
  const high=harmonicSignal(base*2,rate,.25,.02,.01,0,8192)
  const low=harmonicSignal(base,rate,.16,.25,.03,0,8192)
  assert.ok(tracker.sample(high,rate,0)!.frequency>600)
  assert.ok(tracker.sample(low,rate,.1)!.frequency<320)
  assert.ok(tracker.sample(low,rate,.2)!.frequency<320)
  assert.ok(tracker.sample(low,rate,.3)!.frequency<320)
  assert.ok(tracker.sample(high,rate,.4)!.frequency>600)
  assert.equal(tracker.sample(null,rate,.5),null)
  const weakLower=harmonicSignal(base,rate,.008,.25,.002,0,8192)
  assert.ok(tracker.sample(weakLower,rate,2.5)!.frequency<320)
})
