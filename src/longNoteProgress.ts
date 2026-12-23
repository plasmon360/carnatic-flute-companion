import { sessionAnalytics } from './longNoteScore.ts'
import type { PracticeSession } from './longNoteSessions.ts'

export type ProgressPoint = {
  id:string; at:number; targetSeconds:number; score:number|null;
  longestTone:number; longestInTune:number
}
export function practiceProgress(sessions:readonly PracticeSession[], selected:Pick<PracticeSession,'instrument'|'frequency'>):ProgressPoint[]{
  return sessions.filter(s=>s.instrument===selected.instrument && Math.abs(s.frequency-selected.frequency)<0.01 && s.attempts.length>0)
    .map(s=>{
      const analytics=sessionAnalytics(s.attempts,s.targetMs)
      return {
        id:s.id, at:s.startedAt,targetSeconds:s.targetMs/1000,score:analytics.average,
        longestTone:Math.max(0,...analytics.rows.map(r=>r.longestVoicedMs/1000)),
        longestInTune:Math.max(0,...analytics.rows.map(r=>r.longestInTuneMs/1000)),
      }
    }).sort((a,b)=>a.at-b.at)
}
