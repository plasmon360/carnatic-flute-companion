import { noteAt, swaras } from './swaras.ts'

export type PitchEstimate = { frequency: number; confidence: number }

/** YIN-style periodicity detector for one steady note, not chords or speech. */
export function detectPitch(samples: Float32Array, sampleRate: number): PitchEstimate | null {
  if (!Number.isFinite(sampleRate) || sampleRate <= 0 || samples.length < 128) return null
  const size = Math.floor(samples.length / 2)
  const minLag = Math.max(2, Math.floor(sampleRate / 2500))
  const maxLag = Math.min(size - 2, Math.ceil(sampleRate / 80))
  if (maxLag <= minLag) return null
  let mean = 0
  for (const v of samples) mean += v
  mean /= samples.length
  let power = 0
  for (const v of samples) power += (v - mean) ** 2
  if (Math.sqrt(power / samples.length) < 0.005) return null

  const difference = new Float32Array(maxLag + 1)
  const normalized = new Float32Array(maxLag + 1)
  normalized[0] = 1
  let sum = 0
  for (let lag = 1; lag <= maxLag; lag++) {
    let d = 0
    for (let i = 0; i < size; i++) {
      const delta = samples[i] - samples[i + lag]
      d += delta * delta
    }
    difference[lag] = d
    sum += d
    normalized[lag] = sum > 0 ? d * lag / sum : 1
  }

  const threshold = 0.14
  let best = minLag
  while (best < maxLag) {
    if (normalized[best] < threshold) {
      while (best < maxLag && normalized[best + 1] < normalized[best]) best++
      break
    }
    best++
  }
  if (best >= maxLag || normalized[best] >= threshold) return null
  const left = difference[best - 1]
  const middle = difference[best]
  const right = difference[best + 1]
  const curvature = left + right - 2 * middle
  const adjustment = curvature > 0 ? Math.max(-0.5, Math.min(0.5, (left - right) / (2 * curvature))) : 0
  const frequency = sampleRate / (best + adjustment)
  if (frequency < 80 || frequency > 2500 || !Number.isFinite(frequency)) return null
  return { frequency, confidence: 1 - normalized[best] }
}

/** Compare against the selected equal-tempered Sa, including octave and shared swara names. */
export function describePitch(frequency: number, tonic: number, octave: number) {
  if (!Number.isFinite(frequency) || frequency <= 0) return null
  const exactMidi = 69 + 12 * Math.log2(frequency / 440)
  const midi = Math.round(exactMidi)
  const relative = midi - ((octave + 1) * 12 + tonic)
  const position = ((relative % 12) + 12) % 12
  const register = Math.floor(relative / 12)
  const nearest = noteAt(tonic, octave, relative)
  const cents = 1200 * Math.log2(frequency / nearest.frequency)
  const registerName = register === 0 ? 'Middle' : register === 1 ? 'Upper' : register === -1 ? 'Lower' : register > 0 ? `+${register} octaves` : `${register} octaves`
  return {
    frequency, nearest, cents, position, register, registerName,
    possibleSwaras: swaras.filter(s => s.offset === position),
  }
}
