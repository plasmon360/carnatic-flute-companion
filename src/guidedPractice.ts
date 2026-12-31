import { defaultScale, normalizeScale, scalePitch, type FluteScale } from './fluteScale.ts'
import { fingeringCards, ragas, type RagaId } from './fingeringChart.ts'
import { isCustomExercise, type CustomExercise, type CustomExerciseId } from './customExercises.ts'
import { saraliExercises, parseSarali, type SaraliId } from './sarali.ts'

export type PracticeRaga = Exclude<RagaId, 'all'|'bansuri-all'>
/** Palta-style swara drills. Slide a small degree pattern up the octave,
 * then mirror it down. The raga and global flute scale determine pitches. */
function alankarDegrees(pattern:readonly number[]) {
  const span=Math.max(...pattern)
  const up=Array.from({length:8-span},(_,start)=>pattern.map(step=>start+step)).flat()
  return [...up,...up.map(degree=>7-degree)]
}
export const alankarExercises = [
  {id:'alankar-1',name:'Alankar 1 · Straight scale',degrees:[0,1,2,3,4,5,6,7,6,5,4,3,2,1,0]},
  {id:'alankar-2',name:'Alankar 2 · Pairs (S R | R G)',degrees:alankarDegrees([0,1])},
  {id:'alankar-3',name:'Alankar 3 · Triples (S R G | R G M)',degrees:alankarDegrees([0,1,2])},
  {id:'alankar-4',name:'Alankar 4 · Four notes (S R G M)',degrees:alankarDegrees([0,1,2,3])},
  {id:'alankar-5',name:'Alankar 5 · Skips (S G | R M)',degrees:alankarDegrees([0,2])},
  {id:'alankar-6',name:'Alankar 6 · Return (S R S | R G R)',degrees:alankarDegrees([0,1,0])},
  {id:'alankar-7',name:'Alankar 7 · Turn (S R G R | R G M G)',degrees:alankarDegrees([0,1,2,1])},
] as const
// Independent degree generators for elementary scale, interval, and repetition drills.
// Keep the earlier exercise IDs and their exact sequences for saved practice results.
const range=(n:number)=>Array.from({length:n},(_,i)=>i)
const reflect=(up:readonly number[])=>[...up,...up.map(d=>7-d)]
const pyramid=()=>reflect(range(8).flatMap(n=>[...range(n+1),...range(n).reverse()]))
const anchored=()=>reflect(range(7).flatMap(i=>[0,i+1]))
const intervalPairs=[[0,7],[0,4],[1,5],[2,6],[3,7]] as const
const longJumps=()=>[
  ...intervalPairs.flatMap(([a,b])=>[a,b,b,a]),
  ...intervalPairs.flatMap(([a,b])=>[b,a,a,b]),
]
const lowerAnchor=()=>[
  ...[-1,-2,-3,1,2,3,4].flatMap(d=>[0,d,0]),
  ...range(7).map(i=>6-i).flatMap(d=>[7,d,7]),
]
const beginnerAlankar=(number:number,name:string,degrees:number[])=>({id:`beginner-alankar-${number}` as `beginner-alankar-${number}`,name:`${number}. ${name}`,degrees})
// Numbering follows the referenced beginner practice list; the drills are
// generated locally, without using its audio, illustrations, or lesson prose.
export const beginnerAlankarExercises = [
  beginnerAlankar(1,'Straight octave',alankarDegrees([0,1,2,3,4,5,6,7])),
  beginnerAlankar(2,'Each swara twice',alankarDegrees([0,0])),
  beginnerAlankar(3,'Sliding groups of three',alankarDegrees([0,1,2])),
  beginnerAlankar(4,'Sliding groups of four',alankarDegrees([0,1,2,3])),
  beginnerAlankar(5,'Skip one swara',alankarDegrees([0,2])),
  beginnerAlankar(6,'Backward pairs',alankarDegrees([1,0])),
  beginnerAlankar(7,'Three-note return',alankarDegrees([0,1,0])),
  beginnerAlankar(8,'Growing octave pyramid',pyramid()),
  beginnerAlankar(9,'Four-note turn',alankarDegrees([0,1,2,1])),
  beginnerAlankar(10,'Fourth leap and fill',alankarDegrees([0,3,2,1])),
  beginnerAlankar(11,'Four-note reverse step',alankarDegrees([0,1,2,1])),
  beginnerAlankar(12,'Each swara three times',alankarDegrees([0,0,0])),
  beginnerAlankar(13,'Tonic anchor intervals',anchored()),
  beginnerAlankar(14,'Wide interval pairs',longJumps()),
  beginnerAlankar(15,'Sliding groups of five',alankarDegrees([0,1,2,3,4])),
  beginnerAlankar(16,'Five-note return',alankarDegrees([0,1,2,1,0])),
  beginnerAlankar(17,'Each swara four times',alankarDegrees([0,0,0,0])),
  beginnerAlankar(18,'Interlocking groups of three',alankarDegrees([0,1,2,1,2,3])),
  beginnerAlankar(19,'Skip two swaras',alankarDegrees([0,3])),
  beginnerAlankar(20,'Lower-register Sa anchor',lowerAnchor()),
] as const
export function isBeginnerAlankar(id:string) { return beginnerAlankarExercises.some(e=>e.id===id) }
export function isAlankar(id:string) { return isBeginnerAlankar(id)||alankarExercises.some(e=>e.id===id) }
export const basicExercises = [
  { id: 'lower-pa', name: 'Steady Lower Pa', degrees: [-3] },
  { id: 'lower-dha', name: 'Steady Lower Dha', degrees: [-2] },
  { id: 'lower-ni', name: 'Steady Lower Ni', degrees: [-1] },
  { id: 'sa', name: 'Steady Sa', degrees: [0] },
  { id: 'ri', name: 'Steady Ri', degrees: [1] },
  { id: 'ga', name: 'Steady Ga', degrees: [2] },
  { id: 'ma', name: 'Steady Ma', degrees: [3] },
  { id: 'pa', name: 'Steady Pa', degrees: [4] },
  { id: 'dha', name: 'Steady Dha', degrees: [5] },
  { id: 'ni', name: 'Steady Ni', degrees: [6] },
  { id: 'upper-sa', name: 'Steady Upper Sa', degrees: [7] },
  { id: 'upper-ri', name: 'Steady Upper Ri', degrees: [8] },
  { id: 'upper-ga', name: 'Steady Upper Ga', degrees: [9] },
  { id: 'upper-ma', name: 'Steady Upper Ma', degrees: [10] },
  { id: 'lower-to-sa', name: 'Lower Pa to Sa and back', degrees: [-3,-2,-1,0,-1,-2,-3] },
  { id: 'lower-ni-sa', name: 'Lower Ni to Sa and Ri', degrees: [-1,0,1,0,-1] },
  { id: 'upper-sa-ma', name: 'Upper Sa to Ma and back', degrees: [7,8,9,10,9,8,7] },
  { id: 'sa-octaves', name: 'Sa octave jumps', degrees: [0,7,0,7,0] },
  { id: 'pa-octaves', name: 'Lower Pa and middle Pa', degrees: [-3,4,-3,4,-3] },
  { id: 'octave-transition', name: 'Ni to upper Sa and Ri', degrees: [6,7,8,7,6] },
  { id: 'extended-scale', name: 'Extended scale · lower Pa to upper Ma', degrees: [-3,-2,-1,0,1,2,3,4,5,6,7,8,9,10,9,8,7,6,5,4,3,2,1,0,-1,-2,-3] },
  { id: 'two', name: 'Sa and Ri', degrees: [0,1,0,1] },
  { id: 'three', name: 'Three-note pattern', degrees: [0,1,2,0,1,2] },
  { id: 'return', name: 'Up and back', degrees: [0,1,2,1,0] },
  { id: 'five', name: 'Five-note ascent', degrees: [0,1,2,3,4] },
  { id: 'upper', name: 'Pa to upper Sa', degrees: [4,5,6,7,6,5,4] },
  { id: 'scale', name: 'Full scale up and down', degrees: [0,1,2,3,4,5,6,7,6,5,4,3,2,1,0] },
  ...alankarExercises,
  ...beginnerAlankarExercises,
] as const
export type ExerciseId = typeof basicExercises[number]['id'] | SaraliId | CustomExerciseId
export const exercises = [...basicExercises, ...saraliExercises]
export function isSarali(id: ExerciseId): id is SaraliId { return id.startsWith('sarali-') }
export const holdMs = 1000
export const holdSecondOptions = [0.5,1,2,3,4,5] as const
export const tolerance = 25
export const difficulties = [
  {id:'absolute-beginner',name:'Absolute beginner',cents:60},
  {id:'beginner',name:'Beginner',cents:40},
  {id:'intermediate',name:'Intermediate',cents:25},
  {id:'advanced',name:'Advanced',cents:15},
] as const
export type Difficulty = typeof difficulties[number]['id']
export const defaultDifficulty:Difficulty='absolute-beginner'
export type PracticeSettings = {repetitions:number; holdSeconds:number; difficulty?:Difficulty}
export function difficultyFor(id?:Difficulty) { return difficulties.find(d=>d.id===id)??difficulties.find(d=>d.id==='intermediate')! }
export function steadyNoteName(exercise:ExerciseId) {
  const basic=basicExercises.find(e=>e.id===exercise)
  return basic?.degrees.length===1 ? basic.name.replace('Steady ','') : null
}
export const defaultRepetitions = (exercise:ExerciseId)=>steadyNoteName(exercise)?3:1
export function practiceSettings(exercise:ExerciseId, settings?:PracticeSettings):Required<PracticeSettings> {
  const max=isSarali(exercise)?5:10
  return {
    repetitions: settings && Number.isInteger(settings.repetitions) && settings.repetitions>=1 && settings.repetitions<=max ? settings.repetitions : defaultRepetitions(exercise),
    holdSeconds: settings && holdSecondOptions.some(seconds=>seconds===settings.holdSeconds) ? settings.holdSeconds : 1,
    difficulty:difficultyFor(settings?.difficulty).id,
  }
}
/** Guided practice spans lower Pa–Ni, middle Sa–Ni, and upper Sa–Ma.
 * Octave-shifted fingerings are reference starting points, never claimed as calibrated. */
export function practiceCards(raga:PracticeRaga,scale:FluteScale=defaultScale) {
  const middle=fingeringCards(raga,true,scale)
  return Array.from({length:14},(_,i)=>{
    const degree=i-3, register=degree<0?'Lower':degree>=7?'Upper':'Middle'
    if(degree>=0&&degree<=7)return {...middle[degree],degree,register}
    const base=middle[((degree%7)+7)%7]
    const offset=base.offset+12*Math.floor(degree/7)
    const symbols=base.symbols.map(s=>degree<0?s+'\u0323':s+'′')
    return {...base,offset,symbols,degree,register,air:degree<0?'Normal':'Faster',reported:false,...scalePitch(scale,offset)}
  })
}
export function targets(raga: PracticeRaga, exercise: ExerciseId, repetitions=defaultRepetitions(exercise), scale:FluteScale=defaultScale, custom?:CustomExercise) {
  const cards = practiceCards(raga,scale)
  const lesson = saraliExercises.find(e=>e.id===exercise)
  const degrees=custom?.id===exercise&&isCustomExercise(custom)?custom.degrees:basicExercises.find(e=>e.id===exercise)?.degrees??[]
  const notes = lesson ? parseSarali(lesson.lines) : degrees.map((degree,i)=>({degree,units:1,startUnit:i,line:0,column:i}))
  const count=practiceSettings(exercise,{repetitions,holdSeconds:1}).repetitions
  const units=notes.reduce((sum,n)=>sum+n.units,0)
  return Array.from({length:count},(_,rep)=>notes.map(n=>({...cards[n.degree+3],...n,startUnit:n.startUnit+rep*units,line:n.line+rep*(lesson?.lines.length??1),repetition:rep+1}))).flat()
}
export function entryTargets(entry:Pick<PracticeLogEntry,'raga'|'exercise'|'settings'|'scale'|'custom'>) {
  return targets(entry.raga,entry.exercise,practiceSettings(entry.exercise,entry.settings).repetitions,normalizeScale(entry.scale),entry.custom)
}
export type NoteResult = { accuracy: number; intonation: number; stability: number; meanError: number; holdMs: number; acquisitionMs: number }
export type PracticeResult = { custom?:CustomExercise; scale?:FluteScale; settings?:PracticeSettings; id?: string; date: string; raga: PracticeRaga; exercise: ExerciseId; notes: NoteResult[]; accuracy: number; intonation: number; stability: number; score: number; durationMs: number }
const clamp = (x: number) => Math.round(Math.max(0, Math.min(100, x)))
const mean = (xs: number[]) => xs.reduce((a,b) => a+b,0)/xs.length

export class PracticeSession {
  index = 0
  progress = 0
  needsRelease = false
  results: NoteResult[] = []
  private previous: number | null = null
  private releaseFrames = 0
  private voiced = 0
  private correct = 0
  private samples: number[] = []
  private holdStart = 0
  private lastSample: number | null = null
  private targetStart: number
  readonly frequencies: readonly number[]
  readonly started: number
  readonly durations: readonly number[]
  readonly toleranceCents: number
  constructor(frequencies: readonly number[], started: number, durations: readonly number[] = frequencies.map(()=>1), toleranceCents: number = tolerance) { this.frequencies = frequencies; this.started = started; this.targetStart = started; this.durations = durations; this.toleranceCents=toleranceCents }
  get done() { return this.index >= this.frequencies.length }
  sample(frequency: number | null, now: number) {
    if (this.done || (this.lastSample !== null && now <= this.lastSample)) return
    const gap = this.lastSample !== null && now - this.lastSample > 250
    this.lastSample = now
    const cents = frequency && Number.isFinite(frequency) && frequency > 0 ? 1200 * Math.log2(frequency / this.frequencies[this.index]) : null
    if (this.needsRelease) {
      this.releaseFrames = cents === null || Math.abs(cents) >= Math.max(50,this.toleranceCents+1) ? this.releaseFrames + 1 : 0
      if (this.releaseFrames >= 2) { this.needsRelease = false; this.previous = null }
      return
    }
    // Do not penalize the tail of the previous accepted note while changing fingers.
    if (this.previous !== null) {
      if (frequency && Math.abs(1200 * Math.log2(frequency / this.previous)) < 50) return
      this.previous = null
    }
    if (cents !== null) {
      this.voiced++
      if (Math.abs(cents) < 50) this.correct++
    }
    if (gap || cents === null || Math.abs(cents) > this.toleranceCents) {
      this.samples = []
      this.progress = 0
    }
    if (cents === null || Math.abs(cents) > this.toleranceCents) return
    if (!this.samples.length) this.holdStart = now
    this.samples.push(cents)
    this.progress = Math.min(1, (now - this.holdStart) / (holdMs * this.durations[this.index]))
    if (this.progress < 1) return
    const avg = mean(this.samples)
    const deviation = Math.sqrt(mean(this.samples.map(c => (c-avg)**2)))
    this.results.push({
      accuracy: clamp(100 * this.correct / this.voiced),
      intonation: clamp(100 - 2 * mean(this.samples.map(Math.abs))),
      stability: clamp(100 - 4 * deviation),
      meanError: Math.round(avg * 10) / 10,
      holdMs: now - this.holdStart,
      acquisitionMs: this.holdStart - this.targetStart,
    })
    const previous = this.frequencies[this.index++]
    this.needsRelease = !this.done && previous === this.frequencies[this.index]
    this.previous = this.done ? null : previous
    this.releaseFrames = 0
    this.targetStart = now
    this.progress = this.done ? 1 : 0
    this.voiced = this.correct = 0
    this.samples = []
  }
  result(raga: PracticeRaga, exercise: ExerciseId, now: number, date = new Date().toISOString()): PracticeResult {
    if (!this.done || !this.results.length) throw new Error('Session incomplete')
    const accuracy = clamp(mean(this.results.map(n => n.accuracy)))
    const intonation = clamp(mean(this.results.map(n => n.intonation)))
    const stability = clamp(mean(this.results.map(n => n.stability)))
    return { date, raga, exercise, notes: [...this.results], accuracy, intonation, stability, score: clamp(.4*accuracy+.35*intonation+.25*stability), durationMs: now-this.started }
  }
}
export const historyKey = 'carnatic-flute-practice-v1'
export type PracticeAttempt = {
  custom?:CustomExercise; scale?:FluteScale; settings?:PracticeSettings; id: string; status: 'incomplete'; date: string; raga: PracticeRaga; exercise: ExerciseId;
  completedNotes: number; totalNotes: number; durationMs: number; notes?: NoteResult[]
}
export type PracticeLogEntry = PracticeResult | PracticeAttempt
export function isAttempt(entry: PracticeLogEntry): entry is PracticeAttempt {
  return 'status' in entry && entry.status === 'incomplete'
}
function parseLog(raw: string | null): PracticeLogEntry[] {
  const value = JSON.parse(raw ?? '[]')
  return Array.isArray(value) ? value.filter(x => x && typeof x.date === 'string' && Number.isFinite(x.durationMs) && x.durationMs >= 0 &&
    (exercises.some(e => e.id === x.exercise) || (isCustomExercise(x.custom)&&x.custom.id===x.exercise)) && ragas.some(r => r.id !== 'all' && r.id !== 'bansuri-all' && r.id === x.raga) &&
    (x.status === 'incomplete' ? typeof x.id === 'string' && Number.isInteger(x.completedNotes) &&
      Number.isInteger(x.totalNotes) && x.completedNotes >= 0 && x.completedNotes <= x.totalNotes && x.totalNotes > 0 :
      Number.isFinite(x.score) && Array.isArray(x.notes))) : []
}
export function readPracticeLog(storage: Pick<Storage, 'getItem'>): PracticeLogEntry[] {
  try { return parseLog(storage.getItem(historyKey)) } catch { return [] }
}
export function readHistory(storage: Pick<Storage, 'getItem'>): PracticeResult[] {
  return readPracticeLog(storage).filter((entry): entry is PracticeResult => !isAttempt(entry))
}
export function upsertPracticeEntry(log: PracticeLogEntry[], entry: PracticeLogEntry): PracticeLogEntry[] {
  return [entry, ...log.filter(x => !entry.id || x.id !== entry.id)].slice(0,100)
}
export function savePracticeEntry(storage: Pick<Storage,'getItem'|'setItem'>, entry: PracticeLogEntry): PracticeLogEntry[] {
  const log = upsertPracticeEntry(parseLog(storage.getItem(historyKey)),entry)
  storage.setItem(historyKey, JSON.stringify(log))
  return log
}

// Earlier incomplete logs have no note measurements. Do not invent feedback for them.
export function attemptNotes(attempt: PracticeAttempt): NoteResult[] {
  const notes = attempt.notes
  if (!Array.isArray(notes) || notes.length !== attempt.completedNotes || !notes.every(n => n &&
    [n.accuracy,n.intonation,n.stability].every(x=>Number.isFinite(x)&&x>=0&&x<=100) &&
    [n.meanError,n.holdMs,n.acquisitionMs].every(Number.isFinite) && n.holdMs >= 0 && n.acquisitionMs >= 0)) return []
  return notes
}
export function summarizeAttempt(attempt: PracticeAttempt) {
  const notes = attemptNotes(attempt)
  if (!notes.length) return null
  return {accuracy:clamp(mean(notes.map(n=>n.accuracy))),intonation:clamp(mean(notes.map(n=>n.intonation))),stability:clamp(mean(notes.map(n=>n.stability)))}
}
export function deletePracticeEntry(storage: Pick<Storage,'getItem'|'setItem'>, entry: PracticeLogEntry): PracticeLogEntry[] {
  const log = parseLog(storage.getItem(historyKey))
  const index = log.findIndex(item => entry.id ? item.id===entry.id : !item.id && JSON.stringify(item)===JSON.stringify(entry))
  if (index<0) return log
  log.splice(index,1)
  storage.setItem(historyKey,JSON.stringify(log))
  return log
}
