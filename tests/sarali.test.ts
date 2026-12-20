import {test} from 'node:test'
import assert from 'node:assert/strict'
import {saraliExercises,parseSarali} from '../src/sarali.ts'
import {targets,PracticeSession,readHistory,type PracticeResult,type PracticeRaga,type ExerciseId} from '../src/guidedPractice.ts'
import {summarizeProgress} from '../src/progress.ts'
test('14 traditional lessons contain eight units per line, including holds',()=>{
  assert.equal(new Set(saraliExercises.map(e=>e.id)).size,14)
  for(const lesson of saraliExercises){
    const notes=parseSarali(lesson.lines)
    assert.equal(notes.reduce((sum,n)=>sum+n.units,0),lesson.lines.length*8)
    assert.ok(notes.every(n=>n.column+n.units<=8))
    for(const raga of ['harikambhoji','shankarabharanam','mayamalavagowla'] as const){
      assert.ok(targets(raga,lesson.id).every(n=>Number.isFinite(n.frequency)&&n.holes.length===8))
    }
  }
  assert.deepEqual(parseSarali(saraliExercises[9].lines).filter(n=>n.line===1).map(n=>[n.degree,n.units]),[[4,4],[4,4]])
})
test('Harikambhoji uses N2 and upper Sa is F6; other ragas stay distinct',()=>{
  const n=targets('harikambhoji','sarali-1')
  assert.deepEqual(n.slice(0,8).map(c=>c.offset),[0,2,4,5,7,9,10,12])
  assert.equal(n[6].symbols[0],'N₂')
  assert.equal(n[7].name,'F6')
  assert.equal(n[7].frequency,2*n[0].frequency)
  assert.deepEqual(targets('mayamalavagowla','sarali-1').slice(0,8).map(c=>c.offset),[0,1,4,5,7,8,11,12])
})
test('held units require continuous hold and repeated long notes require release',()=>{
  const p=new PracticeSession([700,700],0,[2,1])
  for(let t=0;t<=1900;t+=100)p.sample(700,t)
  assert.equal(p.index,0)
  p.sample(700,2000)
  assert.equal(p.index,1);assert.equal(p.needsRelease,true)
  p.sample(null,2100);p.sample(null,2200)
  for(let t=2300;t<=3300;t+=100)p.sample(700,t)
  assert.equal(p.done,true);assert.equal(p.results[0].holdMs,2000)
})
test('history keeps separate raga and exercise scores',()=>{
  const make=(raga:PracticeRaga,exercise:ExerciseId):PracticeResult=>({date:'2026-12-19',raga,exercise,score:90,accuracy:90,intonation:90,stability:90,durationMs:30000,notes:targets(raga,exercise).map(()=>({accuracy:90,intonation:90,stability:90,meanError:0,holdMs:1000,acquisitionMs:0}))})
  const h=readHistory({getItem:()=>JSON.stringify([make('harikambhoji','sarali-1'),make('harikambhoji','sarali-2'),make('shankarabharanam','sarali-1')])})
  assert.equal(h.length,3)
  assert.equal(summarizeProgress(h,'harikambhoji','sarali-1').sessions.length,1)
  assert.equal(summarizeProgress(h,'harikambhoji').sessions.length,2)
  assert.equal(summarizeProgress(h,'mayamalavagowla').sessions.length,0)
})
