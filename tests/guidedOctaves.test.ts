import test from 'node:test'
import assert from 'node:assert/strict'
import { basicExercises,practiceCards,targets,PracticeSession } from '../src/guidedPractice.ts'
import { summarizeProgress } from '../src/progress.ts'
import { scalePitch } from '../src/fluteScale.ts'
const scale={tonic:8,octave:4}
test('G# bansuri lower Pa, Dha, Ni are an octave below their middle equivalents',()=>{
  const cards=practiceCards('bilawal',scale)
  for(const degree of [-3,-2,-1]){
    const low=cards.find(c=>c.degree===degree)!,middle=cards.find(c=>c.degree===degree+7)!
    assert.ok(Math.abs(low.frequency*2-middle.frequency)<1e-8)
    assert.deepEqual(low.holes,middle.holes)
    assert.equal(low.register,'Lower')
    assert.equal(low.reported,false)
  }
  assert.deepEqual(cards.find(c=>c.degree===-3)?.holes,Array(6).fill('closed'))
})
test('upper Sa Re Ga Ma target the next octave with distinct symbols',()=>{
  const cards=practiceCards('bilawal',scale)
  for(const degree of [7,8,9,10]){
    const high=cards.find(c=>c.degree===degree)!,middle=cards.find(c=>c.degree===degree-7)!
    assert.ok(Math.abs(high.frequency-middle.frequency*2)<1e-8)
    assert.deepEqual(high.holes,middle.holes)
    assert.equal(high.register,'Upper');assert.equal(high.air,'Faster')
    assert.ok(high.symbols[0].endsWith('′'))
  }
})
test('every basic exercise resolves valid fingerings and ordered note targets across supported ragas',()=>{
  for(const raga of ['bilawal','shankarabharanam','harikambhoji','mayamalavagowla'] as const)
    for(const e of basicExercises){
      const notes=targets(raga,e.id,2,scale)
      assert.equal(notes.length,e.degrees.length*2)
      assert.ok(notes.every(n=>Number.isFinite(n.frequency)&&n.holes.length===(raga==='bilawal'?6:8)))
    }
})
test('legacy exercises and sarali retain previous pitches',()=>{
  assert.deepEqual(targets('bilawal','scale',1,scale).map(n=>n.offset),[0,2,4,5,7,9,11,12,11,9,7,5,4,2,0])
  assert.deepEqual(targets('harikambhoji','sarali-1',1,scale).slice(0,8).map(n=>n.offset),[0,2,4,5,7,9,10,12])
})
test('new lower note exercise is scored and visible in progress',()=>{
  const pitch=scalePitch(scale,-5).frequency
  const session=new PracticeSession([pitch],0,[.5],40)
  for(let t=0;t<=500;t+=100)session.sample(pitch,t)
  const result={...session.result('bilawal','lower-pa',500),scale,settings:{repetitions:1,holdSeconds:.5,difficulty:'beginner' as const}}
  assert.equal(result.score,100)
  const stats=summarizeProgress([result],'bilawal','lower-pa',scale)
  assert.equal(stats.swaras.find(s=>s.offset===-5)?.score,100)
})
