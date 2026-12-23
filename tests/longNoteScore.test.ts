import test from 'node:test'
import assert from 'node:assert/strict'
import { evaluateHold, sessionAnalytics } from '../src/longNoteScore.ts'
import { LongNoteSeries } from '../src/longNoteRepeat.ts'
import { recordSessionAudio } from '../src/longNoteSessions.ts'
function samples(ms:number,cents:number,dbfs:number){
  return Array.from({length:ms/100+1},(_,i)=>({at:i*100,cents,dbfs}))
}
test('steady, accurate full hold scores 100',()=>{
  const quality=evaluateHold(samples(5000,0,-40),5000,5000)
  assert.equal(quality.score,100)
})
test('steady off-target note loses accuracy, not steadiness',()=>{
  const quality=evaluateHold(samples(5000,50,-40),5000,5000)
  assert.equal(quality.accuracy,0)
  assert.equal(quality.pitch,100)
  assert.equal(quality.score,60)
})
test('short and silent holds do not score like sustained notes',()=>{
  assert.equal(evaluateHold(samples(1000,0,-40),1000,5000).score,20)
  assert.equal(evaluateHold([{at:0,cents:null,dbfs:-90}],5000,5000).score,0)
})
test('unstable pitch and volume lower their respective subscores',()=>{
  const wobbly=samples(5000,0,-40).map((s,i)=>({...s,cents:i%2?30:-30,dbfs:i%2?-30:-50}))
  const quality=evaluateHold(wobbly,5000,5000)
  assert.ok(quality.pitch<50)
  assert.ok(quality.amplitude<20)
  assert.ok(quality.score<40)
})
test('session averages exclude incomplete holds',()=>{
  const result=sessionAnalytics([{id:1,samples:samples(5000,0,-40),durationMs:5000,complete:true},{id:2,samples:samples(1000,0,-40),durationMs:1000,complete:false}],5000)
  assert.equal(result.average,100)
  assert.equal(result.best,100)
  assert.equal(result.rows[1].score,20)
  assert.equal(result.completed,1)
  assert.equal(result.voicedSeconds,6)
})
test('archive callback retains every repetition beyond the recent UI history',()=>{
  const all:number[]=[]
  const series=new LongNoteSeries(5000,0,a=>all.push(a.id))
  for(let i=0;i<25;i++){
    const start=i*5600
    for(let t=start;t<=start+5000;t+=100)series.sample(0,t,-40)
    for(let t=start+5100;t<=start+5500;t+=100)series.sample(null,t,-90)
  }
  assert.equal(all.length,25)
  assert.equal(series.attempts.length,20)
  assert.equal(all[24],25)
})
test('audio recording uses shared stream and returns recorded chunks without stopping tracks',async()=>{
  const original=globalThis.MediaRecorder
  let used:unknown
  class FakeRecorder{
    state='inactive'
    mimeType='audio/webm'
    ondataavailable:(event:{data:Blob})=>void=()=>{}
    onstop=()=>{}
    constructor(stream:unknown){used=stream}
    start(){this.state='recording'}
    stop(){this.state='inactive';this.ondataavailable({data:new Blob(['audio'])});this.onstop()}
  }
  Object.defineProperty(globalThis,'MediaRecorder',{value:FakeRecorder,configurable:true})
  try{
    const stream={getTracks:()=>{throw Error('shared tracks must not be stopped')}} as unknown as MediaStream
    const recorder=recordSessionAudio(stream)
    assert.equal(used,stream)
    const blob=await recorder.stop()
    assert.equal(blob?.type,'audio/webm')
    assert.equal(await blob?.text(),'audio')
  }finally{Object.defineProperty(globalThis,'MediaRecorder',{value:original,configurable:true})}
})
