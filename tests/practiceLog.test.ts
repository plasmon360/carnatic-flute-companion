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
  assert.equal(progress.swaras.find(s=>s.offset===0)?.count,3)
})

test('incomplete checkpoints retain accepted note metrics without inflating completed scores', async ()=>{
  const {attemptNotes,summarizeAttempt}=await import('../src/guidedPractice.ts')
  const storage=memoryStorage()
  const note=targets('shankarabharanam','sa')[0]
  const session=new PracticeSession([note.frequency,note.frequency,note.frequency],0)
  for(let t=0;t<=1000;t+=100) session.sample(note.frequency,t)
  assert.equal(session.index,1)
  const partial:PracticeAttempt={...attempt,exercise:'sa',totalNotes:3,completedNotes:1,notes:[...session.results],durationMs:1000}
  savePracticeEntry(storage,partial)
  const saved=readPracticeLog(storage)[0]
  assert.ok(isAttempt(saved));assert.equal(attemptNotes(saved).length,1)
  assert.deepEqual(summarizeAttempt(saved),{accuracy:100,intonation:100,stability:100})
  assert.equal(readHistory(storage).length,0)
  assert.equal(summarizeAttempt({...partial,notes:undefined}),null)
  assert.equal(summarizeAttempt({...partial,notes:[]}),null)
})
test('delete removes only the chosen log and preserves other saved sessions',async()=>{
  const {deletePracticeEntry}=await import('../src/guidedPractice.ts')
  const storage=memoryStorage()
  const other={...attempt,id:'other'}
  savePracticeEntry(storage,attempt);savePracticeEntry(storage,other)
  assert.deepEqual(deletePracticeEntry(storage,attempt),[other])
  assert.deepEqual(readPracticeLog(storage),[other])
  const sa=targets('shankarabharanam','sa')[0].frequency
  const s=new PracticeSession([sa],0)
  for(let t=0;t<=1000;t+=100)s.sample(sa,t)
  const legacy=s.result('shankarabharanam','sa',1000)
  savePracticeEntry(storage,legacy)
  assert.deepEqual(deletePracticeEntry(storage,legacy),[other])
  assert.deepEqual(readPracticeLog(storage),[other])
  assert.throws(()=>deletePracticeEntry({getItem:storage.getItem,setItem:()=>{throw Error('blocked')}},other))
})

test('configured Steady Sa repetitions and hold times are saved and compared with legacy sessions',async()=>{
  const {entryTargets,practiceSettings}=await import('../src/guidedPractice.ts')
  const settings={repetitions:5,holdSeconds:2}
  const notes=targets('shankarabharanam','sa',settings.repetitions)
  assert.equal(notes.length,5)
  assert.equal(targets('shankarabharanam','sa').length,3)
  const session=new PracticeSession(notes.map(n=>n.frequency),0,notes.map(n=>n.units*settings.holdSeconds))
  let now=0
  for(let rep=0;rep<5;rep++){
    const start=now
    for(let t=0;t<2000;t+=100){session.sample(notes[0].frequency,now);now+=100}
    assert.equal(session.index,rep)
    session.sample(notes[0].frequency,start+2000);now+=100
    assert.equal(session.index,rep+1)
    if(rep<4){assert.equal(session.done,false);session.sample(null,now);now+=100;session.sample(null,now);now+=100}
  }
  assert.equal(session.done,true)
  const result={...session.result('shankarabharanam','sa',now),id:'five',settings}
  const storage=memoryStorage()
  savePracticeEntry(storage,result)
  const saved=readHistory(storage)[0]
  assert.deepEqual(saved.settings,settings)
  assert.equal(entryTargets(saved).length,5)
  assert.equal(summarizeProgress([saved],'shankarabharanam','sa').sessions.length,1)
  assert.equal(practiceSettings('sa').repetitions,3)
})
test('full exercise repetitions retain ordering and Sarali sustained units',()=>{
  const twice=targets('harikambhoji','two',2)
  assert.deepEqual(twice.map(n=>n.offset),[0,2,0,2,0,2,0,2])
  assert.deepEqual(twice.map(n=>n.repetition),[1,1,1,1,2,2,2,2])
  const lesson=targets('harikambhoji','sarali-10',1)
  const repeated=targets('harikambhoji','sarali-10',3)
  assert.equal(repeated.length,lesson.length*3)
  assert.equal(repeated[lesson.length].startUnit,32)
  assert.equal(repeated.reduce((sum,n)=>sum+n.units,0),96)
})

test('half-second hold settings survive a saved practice session',async()=>{
  const {practiceSettings}=await import('../src/guidedPractice.ts')
  const settings={repetitions:1,holdSeconds:0.5,difficulty:'beginner' as const}
  const sa=targets('shankarabharanam','sa',1)[0].frequency
  const s=new PracticeSession([sa],0,[settings.holdSeconds])
  for(let t=0;t<=500;t+=100)s.sample(sa,t)
  const storage=memoryStorage()
  savePracticeEntry(storage,{...s.result('shankarabharanam','sa',500),settings})
  const saved=readHistory(storage)[0]
  assert.equal(practiceSettings('sa',saved.settings).holdSeconds,0.5)
  assert.equal(saved.notes[0].holdMs,500)
  assert.equal(summarizeProgress([saved],'shankarabharanam','sa').sessions.length,1)
})
