import { defaultScale, sameScale, type FluteScale } from './fluteScale.ts'
import { isCustomExercise } from './customExercises.ts'
import { exercises, practiceCards, targets, entryTargets, type ExerciseId, type PracticeRaga, type PracticeResult, type NoteResult, type PracticeLogEntry } from './guidedPractice.ts'

const average = (values: number[]) => values.length ? values.reduce((sum, n) => sum+n, 0)/values.length : null
const rounded = (value: number | null) => value === null ? null : Math.round(value)
export const noteScore = (note: NoteResult) => Math.round(.4*note.accuracy + .35*note.intonation + .25*note.stability)
const validScore = (n: unknown): n is number => typeof n === 'number' && Number.isFinite(n) && n >= 0 && n <= 100
function validNote(n: NoteResult | null): n is NoteResult {
  return !!n && [n.accuracy,n.intonation,n.stability].every(validScore) &&
    Number.isFinite(n.meanError) && Number.isFinite(n.holdMs) && Number.isFinite(n.acquisitionMs) && n.holdMs >= 0 && n.acquisitionMs >= 0
}

export function summarizeProgress(history: PracticeResult[], raga: PracticeRaga, exercise: ExerciseId | 'all' = 'all', scale:FluteScale=defaultScale) {
  const sessions = history.filter(s => sameScale(s.scale,scale) && s.raga === raga && (exercise === 'all' || s.exercise === exercise) &&
    Number.isFinite(Date.parse(s.date)) && [s.score,s.accuracy,s.intonation,s.stability].every(validScore) &&
    Number.isFinite(s.durationMs) && s.durationMs >= 0 &&
    (exercises.some(e => e.id === s.exercise) || (isCustomExercise(s.custom)&&s.custom.id===s.exercise)) && s.notes.length === entryTargets(s).length && s.notes.every(validNote))
    .sort((a,b)=>Date.parse(a.date)-Date.parse(b.date))
  const cards = practiceCards(raga,scale)
  const swaras = cards.map(card => {
    const observations = sessions.flatMap((session, i) => entryTargets(session).flatMap((target,j) =>
      target.offset === card.offset ? [{ note: session.notes[j], session: i }] : []))
    // Use the mean of the latest five sessions that contained this swara.
    // Each session has equal weight even if the exercise repeats a swara.
    const grouped = [...new Set(observations.map(o=>o.session))].slice(-5).map(i => observations.filter(o=>o.session===i).map(o=>o.note))
    const metric = (fn: (note: NoteResult) => number) => average(grouped.map(notes=>average(notes.map(fn))!))
    const score = rounded(metric(noteScore))
    const error = metric(n=>n.meanError)
    const accuracy = rounded(metric(n=>n.accuracy))
    const intonation = rounded(metric(n=>n.intonation))
    const stability = rounded(metric(n=>n.stability))
    return { offset: card.offset, symbol: card.symbols[0], pitch:card.name, count:observations.length, sessions: new Set(observations.map(o=>o.session)).size, score, accuracy, intonation, stability, meanError: error===null?null:Math.round(error*10)/10, acquisitionMs:metric(n=>n.acquisitionMs) }
  })
  const practiced = swaras.filter(s=>s.score!==null)
  const supported = practiced.filter(s=>s.sessions>=2)
  const weakest = [...supported].sort((a,b)=>a.score!-b.score!)[0] ?? null
  const recommended = weakest ? exercises.find(e=>targets(raga,e.id).some(c=>c.offset===weakest.offset)) ?? null : null
  const recent = sessions.slice(-10)
  return {
    sessions, swaras, practiced:practiced.length, weakest, recommended,
    durationMs: sessions.reduce((sum,s)=>sum+s.durationMs,0),
    best: sessions.length ? Math.max(...sessions.map(s=>s.score)) : null,
    latest: sessions.at(-1)?.score ?? null,
    // Compare non-overlapping blocks of the same size; don't imply a trend with one result.
    change: sessions.length >= 4 ? Math.round(average(sessions.slice(-Math.min(5,Math.floor(sessions.length/2))).map(s=>s.score))! -
      average(sessions.slice(-2*Math.min(5,Math.floor(sessions.length/2)),-Math.min(5,Math.floor(sessions.length/2))).map(s=>s.score))!) : null,
    recent,
  }
}

// History has no implicit raga filter, so every session is discoverable.
export function filterPracticeLog(log: PracticeLogEntry[], raga: PracticeRaga|'all'='all', exercise: ExerciseId|'all'='all', scale?:FluteScale) {
  return log.filter(e=>(!scale||sameScale(e.scale,scale))&&(raga==='all'||e.raga===raga)&&(exercise==='all'||e.exercise===exercise))
    .sort((a,b)=>Date.parse(b.date)-Date.parse(a.date))
}
