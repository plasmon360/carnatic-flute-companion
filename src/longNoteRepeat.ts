import { maxFrameGapMs, type LongNoteSample } from './longNote.ts'

export type HoldPhase = 'ready' | 'holding' | 'release' | 'done'
export type HoldAttempt = { id: number; samples: LongNoteSample[]; durationMs: number; complete: boolean }
const releaseMs = 400

/** Each hold gets a fixed-length recording, even when the note drops out.
 * After a full hold wait for a genuine release, then the next target onset.
 * A repeat count of zero means continue until explicitly stopped. */
export class LongNoteSeries {
  phase: HoldPhase = 'ready'
  samples: LongNoteSample[] = []
  elapsed = 0
  completed = 0
  attempts: HoldAttempt[] = []
  private started: number | null = null
  private releaseStart: number | null = null
  private releaseLast: number | null = null
  private lastAt: number | null = null
  readonly durationMs: number
  readonly repetitions: number
  private onArchive?: (attempt:HoldAttempt)=>void
  constructor(durationMs: number, repetitions: number, onArchive?: (attempt:HoldAttempt)=>void) {
    this.onArchive=onArchive
    this.durationMs = durationMs
    this.repetitions = repetitions
  }
  private archive(complete: boolean) {
    if (!this.samples.length) return
    const id = this.completed + 1
    const attempt={id,samples:[...this.samples],durationMs:this.elapsed,complete}
    this.attempts = [...this.attempts, attempt].slice(-20)
    this.onArchive?.(attempt)
    if (complete) this.completed++
    this.started = null
  }
  sample(cents: number | null, now: number, dbfs: number, hnr?: number | null) {
    if (this.phase === 'done' || (this.lastAt !== null && now <= this.lastAt)) return
    this.lastAt = now
    if (this.phase === 'release') {
      // An unvoiced or clearly different pitch is a release of the target.
      if (cents === null || Math.abs(cents) >= 100) {
        if (this.releaseStart === null || this.releaseLast === null || now-this.releaseLast > maxFrameGapMs) this.releaseStart = now
        this.releaseLast = now
        if (now-this.releaseStart >= releaseMs) this.phase = 'ready'
      } else { this.releaseStart = this.releaseLast = null }
      return
    }
    if (this.phase === 'ready') {
      if (cents === null || Math.abs(cents)>75) return
      this.started = now
      this.samples = []
      this.elapsed = 0
      this.phase = 'holding'
    }
    if (this.started === null) return
    const at = Math.min(this.durationMs, now-this.started)
    this.samples.push({at,cents,dbfs,...(hnr!==undefined?{hnr}:{})})
    this.elapsed = at
    if (at >= this.durationMs) {
      this.archive(true)
      this.phase = this.repetitions > 0 && this.completed >= this.repetitions ? 'done' : 'release'
      this.releaseStart = this.releaseLast = cents === null || Math.abs(cents)>=100 ? now : null
    }
  }
  stop(now: number) {
    if (this.phase === 'holding' && this.started !== null) {
      this.elapsed = Math.max(this.elapsed, Math.min(this.durationMs, now-this.started))
      this.archive(this.elapsed >= this.durationMs)
    }
    this.phase = 'done'
  }
}
