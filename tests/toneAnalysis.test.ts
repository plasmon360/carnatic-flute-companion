import {test} from 'node:test'
import assert from 'node:assert/strict'
import {estimateToneHnr,toneSummary,bestTone,type ToneTrial} from '../src/toneAnalysis.ts'
test('periodic waveform has higher estimated HNR than noisy waveform',()=>{
 const rate=12000,f=400
 const clean=Float32Array.from({length:1800},(_,i)=>.2*Math.sin(2*Math.PI*f*i/rate))
 let seed=1;const noisy=clean.map(v=>{seed=(seed*1664525+1013904223)>>>0;return v+.25*(seed/2**32-.5)})
 assert.ok(estimateToneHnr(clean,rate,f)!>estimateToneHnr(noisy,rate,f)!+10)
})
const trial=(error:number,hnr:number,clipped=false):ToneTrial=>({level:'Soft',duration:5000,points:Array.from({length:50},(_,i)=>({at:i*100,dbfs:-35+i*.1,cents:error,hnr,clipped}))})
test('selects clarity only among sufficiently in-tune valid trials',()=>{
 const trials=[trial(3,12),trial(50,30),trial(9,20),trial(2,35,true)]
 assert.equal(bestTone(trials)?.index,2)
 assert.ok(toneSummary(trials[2]).coverage>=95)
 assert.equal(toneSummary(trials[2]).absoluteError,9)
})
test('rejects weak coverage and missing HNR',()=>{
 const t=trial(0,30); t.points=t.points.map((p,i)=>({...p,cents:i%2?null:p.cents}))
 assert.equal(bestTone([t]),null)
 const u=trial(0,30);u.points=u.points.map(p=>({...p,hnr:null}))
 assert.equal(bestTone([u]),null)
})
