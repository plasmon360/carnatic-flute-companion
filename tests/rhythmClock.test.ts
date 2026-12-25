import { test } from 'node:test'
import assert from 'node:assert/strict'
import {startRhythmClock,countInBeatOptions,defaultCountInBeats} from '../src/rhythmClock.ts'
function context(){
  return {currentTime:0,destination:{},createGain:()=>({gain:{value:0},connect(){},disconnect(){}})} as unknown as AudioContext
}
test('rhythm count-in defaults to 8 beats and scales with tempo',()=>{
  const clock=startRhythmClock(context(),60,'teentaal',.5,16)
  try{assert.equal(defaultCountInBeats,8);assert.ok(Math.abs(clock.startAt-clock.countInAt-8000)<1e-6)}finally{clock.stop()}
  for(const beats of countInBeatOptions){
    const c=startRhythmClock(context(),120,'teentaal',.5,8,beats)
    try{assert.ok(Math.abs(c.startAt-c.countInAt-beats*500)<1e-6)}finally{c.stop()}
  }
})
