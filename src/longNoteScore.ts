import { summarizeLongNote, type LongNoteSample } from './longNote.ts'
import type { HoldAttempt } from './longNoteRepeat.ts'

const clamp=(v:number)=>Math.max(0,Math.min(100,v))

/** A practice heuristic, not a validated musical assessment.
 * Multiplying the voiced metrics by coverage prevents short bursts from scoring as complete holds. */
export function evaluateHold(samples: readonly LongNoteSample[], durationMs:number, targetMs:number) {
  const stats=summarizeLongNote(samples,durationMs)
  const coverage=targetMs>0?clamp(100*stats.voicedMs/targetMs):0
  const accuracy=stats.voicedMs>0?clamp(100*stats.inTuneMs/stats.voicedMs):0
  const pitch=stats.pitchSdCents===null?0:100/(1+(stats.pitchSdCents/25)**2)
  const amplitude=stats.levelSdDb===null?0:100/(1+(stats.levelSdDb/3)**2)
  const score=Math.round(clamp((0.4*accuracy+0.25*pitch+0.2*amplitude+15)*coverage/100))
  return {...stats,coverage,accuracy,pitch,amplitude,score}
}
export function sessionAnalytics(attempts:readonly HoldAttempt[],targetMs:number) {
  const rows=attempts.map(attempt=>({...evaluateHold(attempt.samples,attempt.durationMs,targetMs),id:attempt.id,complete:attempt.complete}))
  const full=rows.filter(r=>r.complete)
  const scores=full.map(r=>r.score)
  const average=scores.length?Math.round(scores.reduce((a,b)=>a+b,0)/scores.length):null
  const best=scores.length?Math.max(...scores):null
  return {rows,average,best,completed:full.length,voicedSeconds:rows.reduce((a,b)=>a+b.voicedMs/1000,0)}
}
