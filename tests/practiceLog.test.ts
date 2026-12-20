import {test} from 'node:test'
import assert from 'node:assert/strict'
import {PracticeSession,targets,savePracticeEntry,readPracticeLog,readHistory,isAttempt,type PracticeAttempt} from '../src/guidedPractice.ts'
import {summarizeProgress} from '../src/progress.ts'
function memoryStorage() {
  const data = new Map<string,string>()
  return {getItem:(k:string)=>data.get(k)??null,setItem:(k:string,v:string)=>{data.set(k,v)}}
}
const attempt: PracticeAttempt = {id:'attempt-1',status:'incomplete',date:'2026-12-19T00:00:00Z',raga:'shankarabharanam',exercise:'two',completedNotes:0,totalNotes:4,durationMs:0}
test('starting practice logs zero completed notes and checkpoints update the same attempt after reload',()=>{
  const storage=memoryStorage()
  savePracticeEntry(storage,attempt)
  assert.deepEqual(readPracticeLog(storage),[attempt])
  savePracticeEntry(storage,{...attempt,completedNotes:2,durationMs:6500})
  assert.equal(readPracticeLog(storage).length,1)
  const entry=readPracticeLog(storage)[0]
  assert.ok(isAttempt(entry));assert.equal(entry.completedNotes,2);assert.equal(entry.durationMs,6500)
  assert.equal(readHistory(storage).length,0)
})
test('a real practice session upgrades its checkpoint to one completed scored entry, preserving other attempts',()=>{
  const storage=memoryStorage()
  savePracticeEntry(storage,{...attempt,id:'earlier-attempt',raga:'harikambhoji'})
  savePracticeEntry(storage,attempt)
  const notes=targets(attempt.raga,attempt.exercise)
  const session=new PracticeSession(notes.map(n=>n.frequency),0)
  let now=0
  for (const n of notes) {
    for(let k=0;k<=10;k++){session.sample(n.frequency,now);now+=100}
    if (!session.done) savePracticeEntry(storage,{...attempt,completedNotes:session.index,durationMs:now})
  }
  assert.ok(session.done)
  savePracticeEntry(storage,{...session.result(attempt.raga,attempt.exercise,now,attempt.date),id:attempt.id})
  const log=readPracticeLog(storage)
  assert.equal(log.length,2);assert.equal(log.filter(isAttempt).length,1)
  const completed=readHistory(storage)
  assert.equal(completed.length,1);assert.equal(completed[0].score,100)
  assert.equal(summarizeProgress(completed,'shankarabharanam','two').sessions.length,1)
  assert.equal(summarizeProgress(completed,'harikambhoji').sessions.length,0)
})
test('failed storage writes throw rather than falsely confirming a save',()=>{
  assert.throws(()=>savePracticeEntry({getItem:()=>null,setItem:()=>{throw Error('blocked')}},attempt))
})

test('Steady Sa completes three separate holds and its result survives reload and progress filtering',()=>{
  const storage=memoryStorage()
  const notes=targets('shankarabharanam','sa')
  const sa=notes[0].frequency
  const session=new PracticeSession(notes.map(n=>n.frequency),0)
  let now=0
  for(let i=0;i<3;i++){
    for(let k=0;k<=10;k++){session.sample(sa,now);now+=100}
    if(i<2){session.sample(null,now);now+=100;session.sample(null,now);now+=100}
  }
  assert.equal(session.done,true)
  const result={...session.result('shankarabharanam','sa',now),id:'steady-sa'}
  savePracticeEntry(storage,result)
  const log=readPracticeLog(storage)
  assert.deepEqual(log,[result])
  const progress=summarizeProgress(readHistory(storage),'shankarabharanam','sa')
  assert.equal(progress.sessions.length,1)
  assert.equal(progress.best,100)
  assert.equal(progress.swaras[0].count,3)
})
