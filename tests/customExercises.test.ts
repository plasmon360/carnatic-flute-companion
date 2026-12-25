import test from 'node:test'
import assert from 'node:assert/strict'
import { parseCustomDegrees,degreeToken,readCustomExercises,saveCustomExercise,type CustomExercise } from '../src/customExercises.ts'
import { targets,entryTargets,PracticeSession,readPracticeLog,savePracticeEntry } from '../src/guidedPractice.ts'
import { summarizeProgress } from '../src/progress.ts'
const custom:CustomExercise={id:'custom-test-123',name:'My octave jumps',degrees:[-3,0,7,0]}
const scale={tonic:8,octave:4}
function storage(){const map=new Map<string,string>();return {getItem:(k:string)=>map.get(k)??null,setItem:(k:string,v:string)=>{map.set(k,v)}}}
test('parse notes with register words, commas, apostrophes and Ri alias',()=>{
  assert.deepEqual(parseCustomDegrees("Lower Pa → Sa, Ri Ga Upper Sa Re' Ma'").degrees,[-3,0,1,2,7,8,10])
  assert.deepEqual(parseCustomDegrees("Pa- Dha- Ni- Sa Sa′").degrees,[-3,-2,-1,0,7])
  for(let d=-3;d<=10;d++)assert.deepEqual(parseCustomDegrees(degreeToken(d)).degrees,[d])
})
test('invalid or unsupported notes and empty sequences are rejected',()=>{
  for(const value of ["", "Sa-","Pa'","Sa X","Sa ".repeat(65)])assert.ok(parseCustomDegrees(value).error)
})
test('save/reload custom exercises without overwriting their historical IDs',()=>{
  const s=storage();saveCustomExercise(s,custom)
  assert.deepEqual(readCustomExercises(s),[custom])
  assert.throws(()=>saveCustomExercise(s,{...custom,degrees:[0]}))
})
test('custom targets respect pitch, repetitions and saved note order',()=>{
  const notes=targets('bilawal',custom.id,2,scale,custom)
  assert.deepEqual(notes.map(n=>n.offset),[-5,0,12,0,-5,0,12,0])
  assert.deepEqual(notes.map(n=>n.repetition),[1,1,1,1,2,2,2,2])
  assert.ok(notes.every(n=>n.holes.length===6))
})
test('custom session log retains note snapshot even without exercise library',()=>{
  const notes=targets('bilawal',custom.id,1,scale,custom)
  const session=new PracticeSession(notes.map(n=>n.frequency),0,[.5,.5,.5,.5],40)
  let time=0
  for(const note of notes){for(let t=0;t<=500;t+=100)session.sample(note.frequency,time+t);time+=600}
  const result={...session.result('bilawal',custom.id,time),scale,custom,settings:{repetitions:1,holdSeconds:.5,difficulty:'beginner' as const}}
  const s=storage();savePracticeEntry(s,result)
  const log=readPracticeLog(s)
  assert.equal(log.length,1)
  assert.deepEqual(entryTargets(log[0]).map(n=>n.offset),[-5,0,12,0])
  assert.equal(summarizeProgress([result],'bilawal',custom.id,scale).best,100)
})
