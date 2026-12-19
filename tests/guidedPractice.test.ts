import { test } from 'node:test'
import assert from 'node:assert/strict'
import { PracticeSession, targets, readHistory, historyKey } from '../src/guidedPractice.ts'
const sa = 698.456
const ri = sa * 2**(2/12)
const at = (f: number, cents: number) => f * 2**(cents/1200)
function hold(s: PracticeSession, f: number, start: number) {
  for (let t=start; t<=start+1000; t+=100) s.sample(f,t)
}
test('exercise uses the selected raga and F5 Sa', () => {
  assert.deepEqual(targets('shankarabharanam','three').map(n=>n.name), ['F5','G5','A5','F5','G5','A5'])
  assert.deepEqual(targets('mayamalavagowla','three').map(n=>n.symbols[0]), ['S','R₁','G₃','S','R₁','G₃'])
})
test('requires a full uninterrupted second and ignores silence or octave mismatch', () => {
  const s = new PracticeSession([sa],0)
  hold(s,sa*2,0)
  hold(s,at(sa,30),1100)
  assert.equal(s.index,0)
  for(let t=2200;t<=3000;t+=100) s.sample(sa,t)
  s.sample(null,3100)
  assert.equal(s.progress,0)
  hold(s,sa,3200)
  assert.equal(s.done,true)
  assert.ok(s.result('shankarabharanam','sa',4200).accuracy<100)
})
test('long sampling gap cannot complete a hold', () => {
  const s = new PracticeSession([sa],0)
  s.sample(sa,0); s.sample(sa,1500)
  assert.equal(s.progress,0)
  assert.equal(s.done,false)
})
test('repeated notes require a new onset', () => {
  const s = new PracticeSession([sa,sa],0)
  hold(s,sa,0); hold(s,sa,1100)
  assert.equal(s.index,1)
  assert.equal(s.needsRelease,true)
  s.sample(null,2200); s.sample(null,2300)
  assert.equal(s.needsRelease,false)
  hold(s,sa,2400)
  assert.equal(s.done,true)
})
test('previous note tail and silent transition time do not lower score', () => {
  const s = new PracticeSession([sa,ri],0)
  hold(s,sa,0); hold(s,sa,1100)
  s.sample(null,4000)
  hold(s,ri,8000)
  const r = s.result('shankarabharanam','two',9000)
  assert.equal(r.score,100)
  assert.equal(r.notes[1].acquisitionMs,7000)
  assert.equal(r.notes[1].holdMs,1000)
})
test('a steady but sharp note reduces intonation not stability', () => {
  const s=new PracticeSession([sa],0)
  hold(s,at(sa,20),0)
  const r=s.result('shankarabharanam','sa',1000)
  assert.equal(r.accuracy,100)
  assert.equal(r.intonation,60)
  assert.equal(r.stability,100)
  assert.equal(r.score,86)
})
test('history handles corrupt or inaccessible storage', () => {
  assert.deepEqual(readHistory({getItem:()=>'{bad'}),[])
  assert.deepEqual(readHistory({getItem:()=>{throw Error()}}),[])
  const s=new PracticeSession([sa],0); hold(s,sa,0)
  const r=s.result('shankarabharanam','sa',1000)
  assert.deepEqual(readHistory({getItem:k=>k===historyKey?JSON.stringify([r]):null}),[r])
})
