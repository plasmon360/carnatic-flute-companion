export type LongNoteSample = { at: number; cents: number | null; dbfs: number }
const mean = (values: readonly number[]) => values.reduce((sum, v) => sum + v, 0) / values.length
const sd = (values: readonly number[]) => {
  if (values.length < 2) return null
  const center = mean(values)
  return Math.sqrt(mean(values.map(v => (v - center) ** 2)))
}
export const inTuneCents = 25
export const maxFrameGapMs = 250

/** Time-weighted coverage uses at most 250 ms per microphone frame; an
 * interruption or delayed browser callback never counts as a continuous hold. */
export function summarizeLongNote(samples: readonly LongNoteSample[], durationMs: number) {
  const voiced = samples.filter(s => s.cents !== null)
  const pitch = voiced.map(s => s.cents!)
  const levels = voiced.map(s => s.dbfs)
  let voicedMs = 0, inTuneMs = 0, current = 0, longest = 0
  let voicedRun=0, longestVoicedMs=0
  for (let i = 0; i < samples.length; i++) {
    const s = samples[i]
    const next = Math.min(durationMs, samples[i+1]?.at ?? durationMs)
    const span = Math.max(0, next - s.at)
    const observed = Math.min(span, maxFrameGapMs)
    if (s.cents !== null) {
      voicedMs += observed
      voicedRun += observed
      longestVoicedMs=Math.max(longestVoicedMs,voicedRun)
    } else voicedRun=0
    if (s.cents !== null && Math.abs(s.cents) <= inTuneCents) {
      inTuneMs += observed
      current += observed
      longest = Math.max(longest, current)
    } else current = 0
    if (span > maxFrameGapMs) {current = 0;voicedRun=0}
  }
  return {
    durationMs,
    voicedMs,
    inTuneMs,
    longestInTuneMs: longest,
    longestVoicedMs,
    pitchMeanCents: pitch.length ? mean(pitch) : null,
    pitchSdCents: sd(pitch),
    levelSdDb: sd(levels),
    voicedPercent: durationMs > 0 ? 100 * voicedMs / durationMs : 0,
    inTunePercent: durationMs > 0 ? 100 * inTuneMs / durationMs : 0,
  }
}
