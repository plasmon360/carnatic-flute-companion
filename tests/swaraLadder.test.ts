import {test} from 'node:test'
import assert from 'node:assert/strict'
import {ladderState} from '../src/swaraLadder.ts'
import {targets} from '../src/guidedPractice.ts'
test('mascot climbs or descends only at accepted-note checkpoints',()=>{
  const notes=targets('mayamalavagowla','return',1)
  assert.equal(ladderState(notes,0).landed,null)
  assert.equal(ladderState(notes,0).target,0)
  assert.equal(ladderState(notes,1).landed,0)
  assert.equal(ladderState(notes,1).direction,'up')
  assert.equal(ladderState(notes,3).landed,4)
  assert.equal(ladderState(notes,3).direction,'down')
  assert.equal(ladderState(notes,5).landed,0)
  assert.ok(ladderState(notes,5).finished)
})
test('listen preview highlights a rung but does not advance mascot or score',()=>{
  const notes=targets('harikambhoji','five',1)
  const state=ladderState(notes,0,3)
  assert.equal(state.target,5)
  assert.equal(state.count,0)
  assert.equal(state.landed,null)
  assert.equal(state.finished,false)
})
test('repeat Sa earns a star for each accepted note on the same rung',()=>{
  const notes=targets('shankarabharanam','sa',3)
  assert.equal(ladderState(notes,1).direction,'same')
  assert.equal(ladderState(notes,2).landed,0)
  assert.equal(ladderState(notes,3).count,3)
  assert.ok(ladderState(notes,3).finished)
})
