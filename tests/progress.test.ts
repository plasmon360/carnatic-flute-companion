import { test } from 'node:test'
import assert from 'node:assert/strict'
import { summarizeProgress } from '../src/progress.ts'
import { targets, type PracticeRaga, type ExerciseId, type PracticeResult } from '../src/guidedPractice.ts'
function session(date:string, raga:PracticeRaga='shankarabharanam', exercise:ExerciseId='three', score=80):PracticeResult {
  return {date,raga,exercise,score,accuracy:score,intonation:score,stability:score,durationMs:10000,notes:targets(raga,exercise).map((c)=>({accuracy:c.offset===2?50:score,intonation:c.offset===2?50:score,stability:c.offset===2?50:score,meanError:3,holdMs:1000,acquisitionMs:1200}))}
}
test('empty history shows no fabricated scores or mastery',()=>{
  const s=summarizeProgress([],'shankarabharanam')
  assert.equal(s.best,null);assert.equal(s.practiced,0);assert.equal(s.weakest,null)
  assert.equal(s.swaras.length,14);assert.deepEqual(s.swaras.map(n=>n.offset),[-5,-3,-1,0,2,4,5,7,9,11,12,14,16,17]);assert.ok(s.swaras.every(n=>n.score===null))
})
test('groups by raga and exercise and detects repeated swara',()=>{
  const a=session('2026-01-01'), b=session('2026-01-02'), c=session('2026-01-03','mayamalavagowla')
  const s=summarizeProgress([b,c,a],'shankarabharanam','three')
  assert.equal(s.sessions.length,2);assert.equal(s.durationMs,20000);assert.equal(s.practiced,3)
  assert.equal(s.weakest?.symbol,'R₂');assert.equal(s.weakest?.count,4);assert.equal(s.recommended?.id,'ri')
  assert.equal(s.swaras.find(n=>n.symbol==='G₃')?.score,80)
  assert.equal(s.swaras.find(n=>n.symbol==='M₁')?.score,null)
  assert.equal(summarizeProgress([a],'shankarabharanam','two').sessions.length,0)
  assert.equal(summarizeProgress([c],'mayamalavagowla').swaras.find(n=>n.symbol==='R₁')?.pitch,'F♯5')
})
test('one session is insufficient for a weak swara recommendation',()=>{
  assert.equal(summarizeProgress([session('2026-01-01')],'shankarabharanam').weakest,null)
})
test('trend is chronological and uses non-overlapping blocks',()=>{
  const h=[session('2026-01-04','shankarabharanam','three',90),session('2026-01-01','shankarabharanam','three',50),session('2026-01-03','shankarabharanam','three',80),session('2026-01-02','shankarabharanam','three',60)]
  const s=summarizeProgress(h,'shankarabharanam')
  assert.deepEqual(s.recent.map(x=>x.score),[50,60,80,90]);assert.equal(s.change,30)
})
test('rejects incomplete or invalid stored notes',()=>{
  const a=session('2026-01-01');a.notes.pop()
  const b=session('2026-01-02');b.notes[0].stability=NaN
  assert.equal(summarizeProgress([a,b],'shankarabharanam').sessions.length,0)
})
test('unified history shows completed and incomplete attempts across all ragas, newest first', async ()=>{
  const {filterPracticeLog}=await import('../src/progress.ts')
  const a=session('2026-12-17','shankarabharanam','sa')
  const b=session('2026-12-19','harikambhoji','sarali-1')
  const partial={id:'partial',status:'incomplete' as const,date:'2026-12-18',raga:'mayamalavagowla' as const,exercise:'sa' as const,completedNotes:1,totalNotes:3,durationMs:7500}
  const log=[a,b,partial]
  assert.deepEqual(filterPracticeLog(log),[b,partial,a])
  assert.deepEqual(filterPracticeLog(log,'mayamalavagowla'),[partial])
  assert.deepEqual(filterPracticeLog(log,'all','sa'),[partial,a])
  assert.deepEqual(filterPracticeLog(log,'harikambhoji','sa'),[])
  assert.equal(log[0],a)
})

test('steady Ma, Pa, Dha and Ni appear separately in practice progress and recommendations',()=>{
  for(const exercise of ['ma','pa','dha','ni'] as const){
    const first=session('2026-12-20','mayamalavagowla',exercise)
    const second=session('2026-12-21','mayamalavagowla',exercise)
    const progress=summarizeProgress([first,second],'mayamalavagowla',exercise)
    assert.equal(progress.sessions.length,2)
    assert.equal(progress.practiced,1)
    assert.equal(progress.weakest?.count,6)
    assert.equal(progress.recommended?.id,exercise)
  }
})
