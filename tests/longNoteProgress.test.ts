import test from 'node:test'
import assert from 'node:assert/strict'
import { summarizeLongNote } from '../src/longNote.ts'
import { practiceProgress } from '../src/longNoteProgress.ts'
import type { PracticeSession } from '../src/longNoteSessions.ts'
function session(id:string,at:number,duration:number,frequency=415.3,complete=true):PracticeSession{
  const samples=Array.from({length:duration/100+1},(_,i)=>({at:i*100,cents:0,dbfs:-40}))
  return {id,startedAt:at,endedAt:at+duration,instrument:'Bansuri',note:'G#4',frequency,targetMs:duration,repetitions:1,attempts:[{id:1,samples,durationMs:duration,complete}],audio:null}
}
test('progress preserves different hold durations in chronological order and excludes other notes',()=>{
  const older=session('5s',1000,5000)
  const newer=session('8s',9000,8000)
  const points=practiceProgress([newer,session('other',5000,6000,523.25),older],older)
  assert.deepEqual(points.map(p=>[p.id,p.longestTone,p.longestInTune,p.score]),[['5s',5,5,100],['8s',8,8,100]])
})
test('partial session contributes actual duration but no average score',()=>{
  const s=session('partial',1000,5000,415.3,false)
  s.targetMs=8000
  const point=practiceProgress([s],s)[0]
  assert.equal(point.targetSeconds,8)
  assert.equal(point.longestTone,5)
  assert.equal(point.score,null)
})
test('silence and missing frames break continuous holds',()=>{
  const stats=summarizeLongNote([{at:0,cents:0,dbfs:-40},{at:100,cents:0,dbfs:-40},{at:200,cents:null,dbfs:-90},{at:300,cents:0,dbfs:-40},{at:1000,cents:0,dbfs:-40},{at:1100,cents:0,dbfs:-40}],1200)
  assert.equal(stats.longestVoicedMs,250)
  assert.equal(stats.longestInTuneMs,250)
  assert.equal(stats.voicedMs,650)
})
test('a detected off-target tone is not an in-tune hold',()=>{
  const stats=summarizeLongNote([{at:0,cents:50,dbfs:-40},{at:100,cents:50,dbfs:-40}],200)
  assert.equal(stats.longestVoicedMs,200)
  assert.equal(stats.longestInTuneMs,0)
})
