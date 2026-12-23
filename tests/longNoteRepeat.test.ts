import { test } from 'node:test'
import assert from 'node:assert/strict'
import { LongNoteSeries } from '../src/longNoteRepeat.ts'

function frames(s:LongNoteSeries,from:number,to:number,cents:number|null) {
  for(let t=from;t<=to;t+=100) s.sample(cents,t,-40)
}
for (const seconds of [5,6,10]) {
  test(`${seconds}s repetitions wait for release and restart on next target`,()=>{
    const s=new LongNoteSeries(seconds*1000,2)
    frames(s,0,500,null)
    assert.equal(s.phase,'ready')
    const end=1000+seconds*1000
    frames(s,1000,end,0)
    assert.equal(s.phase,'release')
    assert.equal(s.completed,1)
    assert.equal(s.attempts[0].durationMs,seconds*1000)
    frames(s,end+100,end+1600,0)
    assert.equal(s.phase,'release')
    frames(s,end+1700,end+2100,null)
    assert.equal(s.phase,'ready')
    frames(s,end+2200,end+2600,200)
    assert.equal(s.phase,'ready')
    const next=end+2700
    frames(s,next,next+seconds*1000,5)
    assert.equal(s.phase,'done')
    assert.equal(s.completed,2)
    assert.equal(s.attempts[1].samples[0].at,0)
    assert.equal(s.attempts[1].durationMs,seconds*1000)
    s.stop(next+seconds*1000+100)
    assert.equal(s.attempts.length,2)
  })
}
test('short pitch dropout does not restart and a partial hold is preserved',()=>{
  const s=new LongNoteSeries(6000,0)
  frames(s,0,6000,0)
  frames(s,6100,6300,null)
  frames(s,6400,6600,0)
  assert.equal(s.phase,'release')
  frames(s,6700,7100,null)
  assert.equal(s.phase,'ready')
  frames(s,7200,8200,0)
  s.stop(8250)
  assert.equal(s.phase,'done')
  assert.equal(s.completed,1)
  assert.equal(s.attempts[1].complete,false)
  assert.equal(s.attempts[1].durationMs,1050)
})
test('silence during active hold stays in the recording',()=>{
  const s=new LongNoteSeries(6000,1)
  frames(s,0,1000,0)
  frames(s,1100,6000,null)
  assert.equal(s.phase,'done')
  assert.equal(s.attempts[0].samples.at(-1)?.cents,null)
  assert.equal(s.attempts[0].durationMs,6000)
})
test('continuous mode keeps the latest 20 attempts',()=>{
  const s=new LongNoteSeries(6000,0)
  for(let i=0;i<25;i++){
    const start=i*6600
    frames(s,start,start+6000,0)
    frames(s,start+6100,start+6500,null)
  }
  assert.equal(s.completed,25)
  assert.equal(s.attempts.length,20)
  assert.equal(s.attempts[0].id,6)
  assert.equal(s.phase,'ready')
})
