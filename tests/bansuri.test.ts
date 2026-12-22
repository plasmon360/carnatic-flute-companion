import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readInstrument,readInstrumentScale,instrumentKey,bansuriScaleKey} from '../src/instrument.ts'
import {scaleStorageKey} from '../src/fluteScale.ts'
import {fingeringCards,matchFingeringPitch,instrumentRagas} from '../src/fingeringChart.ts'
import {targets,readPracticeLog} from '../src/guidedPractice.ts'
const c={tonic:0,octave:5}
test('bansuri defaults to C5 without overwriting existing Carnatic Sa',()=>{
  const storage={getItem:(key:string)=>key===scaleStorageKey?JSON.stringify({tonic:5,octave:5}):null}
  assert.equal(readInstrument(storage),'bansuri')
  assert.deepEqual(readInstrumentScale(storage,'bansuri'),c)
  assert.deepEqual(readInstrumentScale(storage,'venu'),{tonic:5,octave:5})
  const saved={getItem:(key:string)=>key===instrumentKey?'venu':key===bansuriScaleKey?'{"tonic":8,"octave":4}':null}
  assert.equal(readInstrument(saved),'venu')
  assert.deepEqual(readInstrumentScale(saved,'bansuri'),{tonic:8,octave:4})
})
test('Bilawal and chromatic charts use correct notes, six holes, and octave-aware highlighting',()=>{
  const cards=fingeringCards('bilawal',true,c)
  assert.deepEqual(cards.map(n=>n.name),['C5','D5','E5','F5','G5','A5','B5','C6'])
  assert.deepEqual(cards.map(n=>n.symbols[0]),['Sa','Re','Ga','Ma','Pa','Dha','Ni','Sa′'])
  assert.deepEqual(cards[0].holes,['closed','closed','closed','open','open','open'])
  assert.deepEqual(cards[3].holes,['partial','open','open','open','open','open'])
  assert.ok(cards[4].holes.every(x=>x==='closed'))
  assert.equal(fingeringCards('bansuri-all',false,c).length,12)
  assert.equal(matchFingeringPitch(cards[4].frequency,'bilawal',true,c)?.card?.offset,7)
  assert.equal(matchFingeringPitch(cards[0].frequency/2,'bilawal',true,c)?.status,'outside-register')
  assert.deepEqual(instrumentRagas(true).map(r=>r.id),['bansuri-all','bilawal'])
})
test('guided practice uses the selected instrument scale and log parsing retains Bilawal',()=>{
  const g={tonic:8,octave:4}
  const seq=targets('bilawal','three',1,g)
  assert.deepEqual(seq.map(n=>n.offset),[0,2,4,0,2,4])
  assert.ok(seq.every(n=>n.holes.length===6))
  assert.equal(seq[0].frequency.toFixed(2),'415.30')
  const entry={status:'incomplete',id:'x',date:'2026-12-21',durationMs:20,raga:'bilawal',exercise:'three',completedNotes:0,totalNotes:6,scale:g}
  assert.equal(readPracticeLog({getItem:()=>JSON.stringify([entry])})[0].raga,'bilawal')
})
