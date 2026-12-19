import { noteAt, swaras } from './swaras.ts'

export type PitchEstimate = { frequency: number; confidence: number }

/** Hann-windowed spectral amplitude; nearby bins help reject leakage/noise. */
function spectralAmplitude(samples: Float32Array, sampleRate: number, frequency: number) {
  let real = 0
  let imag = 0
  const omega = 2 * Math.PI * frequency / sampleRate
  for (let i = 0; i < samples.length; i++) {
    const value = samples[i] * (0.5 - 0.5 * Math.cos(2 * Math.PI * i / (samples.length - 1)))
    real += value * Math.cos(omega * i)
    imag += value * Math.sin(omega * i)
  }
  return 4 * Math.hypot(real, imag) / (samples.length - 1)
}

function refinedLag(difference: Float32Array, lag: number) {
  const left = difference[lag - 1]
  const middle = difference[lag]
  const right = difference[lag + 1]
  const curvature = left + right - 2 * middle
  return lag + (curvature > 0 ? Math.max(-0.5, Math.min(0.5, (left - right) / (2 * curvature))) : 0)
}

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
  const rms = Math.sqrt(power / samples.length)
  if (rms < 0.005) return null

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
  // A strong second harmonic can produce an early minimum at half the true period.
  // A weak fundamental may barely change the periodicity score (especially
  // with breath noise); require a coherent odd harmonic above the spectral
  // noise floor, plus a plausible longer period. Never blindly halve the pitch.
  const doubled = 2 * refinedLag(difference, best)
  if (doubled < maxLag) {
    const radius = Math.max(2, Math.ceil(doubled * 0.025))
    let candidate = Math.max(best + 1, Math.floor(doubled) - radius)
    const end = Math.min(maxLag - 1, Math.ceil(doubled) + radius)
    for (let lag = candidate + 1; lag <= end; lag++) {
      if (normalized[lag] < normalized[candidate]) candidate = lag
    }
    if (normalized[candidate] <= normalized[best] + 0.004) {
      // The dominant harmonic gives a more precise frequency for probing weak peaks.
      const lower = sampleRate / doubled
      const binOffset = 3 * sampleRate / samples.length
      const oddEvidence = [1, 3, 5].some(harmonic => {
        const f = harmonic * lower
        if (f - binOffset <= 0 || f + binOffset >= sampleRate / 2) return false
        const amplitude = spectralAmplitude(samples, sampleRate, f)
        const background = Math.max(
          spectralAmplitude(samples, sampleRate, f - binOffset),
          spectralAmplitude(samples, sampleRate, f + binOffset),
        )
        return amplitude > Math.max(0.004 * rms, 5 * background)
      })
      if (oddEvidence) best = candidate
    }
  }
  const frequency = sampleRate / refinedLag(difference, best)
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
