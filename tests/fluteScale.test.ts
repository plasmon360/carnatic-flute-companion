import { test } from 'node:test'
import assert from 'node:assert/strict'
import { defaultScale, readScale, scalePitch, scaleOptions, sameScale } from '../src/fluteScale.ts'
import { fingeringCards, matchFingeringPitch } from '../src/fingeringChart.ts'
import { targets, entryTargets, type PracticeResult } from '../src/guidedPractice.ts'
import { filterPracticeLog, summarizeProgress } from '../src/progress.ts'

const c4 = {tonic:0,octave:4}
test('global scale defaults to F5 and restores valid saved choices',()=>{
  assert.deepEqual(readScale({getItem:()=>null}),defaultScale)
  assert.deepEqual(readScale({getItem:()=>'{bad'}),defaultScale)
  assert.deepEqual(readScale({getItem:()=>JSON.stringify({tonic:12,octave:4})}),defaultScale)
  assert.deepEqual(readScale({getItem:()=>JSON.stringify(c4)}),c4)
  assert.equal(scaleOptions.flatMap(g=>g.options).length,36)
  assert.equal(scalePitch().name,'F5')
  assert.ok(sameScale(undefined,defaultScale))
})
test('pitch positions transpose across octave boundaries',()=>{
  assert.equal(scalePitch(c4,0).name,'C4')
  assert.equal(scalePitch(c4,2).name,'D4')
  assert.equal(scalePitch(c4,12).name,'C5')
  assert.equal(scalePitch({tonic:11,octave:5},1).name,'C6')
  assert.equal(scalePitch(c4,-12).name,'C3')
})
test('fingering pitches transpose but relative finger patterns do not',()=>{
  const f=fingeringCards('all',true), c=fingeringCards('all',true,c4)
  assert.equal(c.length,13)
  assert.deepEqual(c.map(x=>x.holes),f.map(x=>x.holes))
  assert.equal(c[0].name,'C4')
  assert.equal(c[12].name,'C5')
  assert.ok(f[0].reported)
  assert.ok(!c[0].reported)
  assert.equal(matchFingeringPitch(c[2].frequency,'all',false,c4)?.card?.name,'D4')
  assert.equal(matchFingeringPitch(f[0].frequency,'all',false,c4)?.status,'outside-register')
})
test('guided practice and Sarali Varisai follow the global scale',()=>{
  const c=targets('harikambhoji','sarali-1',1,c4)
  const f=targets('harikambhoji','sarali-1',1)
  assert.deepEqual(c.map(n=>n.offset),f.map(n=>n.offset))
  assert.equal(c[0].name,'C4')
  assert.ok(c.some(n=>n.name==='C5'))
  assert.equal(targets('mayamalavagowla','two',1,c4)[1].name,'C♯4')
})
test('old F5 logs and newly saved scale logs stay separate',()=>{
  const legacy:PracticeResult={date:'2026-12-19',raga:'shankarabharanam',exercise:'sa',score:80,accuracy:80,intonation:80,stability:80,durationMs:3000,notes:targets('shankarabharanam','sa').map(()=>({accuracy:80,intonation:80,stability:80,meanError:0,holdMs:1000,acquisitionMs:1000}))}
  const newer={...legacy,date:'2026-12-20',scale:c4}
  const log=[legacy,newer]
  assert.deepEqual(filterPracticeLog(log,'all','all',defaultScale),[legacy])
  assert.deepEqual(filterPracticeLog(log,'all','all',c4),[newer])
  assert.equal(entryTargets(legacy)[0].name,'F5')
  assert.equal(entryTargets(newer)[0].name,'C4')
  assert.equal(summarizeProgress(log,'shankarabharanam','all',c4).sessions.length,1)
  assert.equal(summarizeProgress(log,'shankarabharanam','all',c4).swaras.find(s=>s.offset===0)?.pitch,'C4')
  assert.equal(summarizeProgress(log,'shankarabharanam').sessions.length,1)
})
