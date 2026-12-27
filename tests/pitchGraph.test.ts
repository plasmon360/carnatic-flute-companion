import {test} from 'node:test'
import assert from 'node:assert/strict'
import {noteAt} from '../src/swaras.ts'
import {relativeSemitones,pitchGraphRange,pitchGraphRows,pitchGraphSegments} from '../src/pitchGraph.ts'
test('pitch graph uses continuous semitone coordinates relative to selected Sa',()=>{
  const sa=noteAt(8,4,0).frequency
  assert.ok(Math.abs(relativeSemitones(sa*2**(0.37/12),sa)!-.37)<1e-9)
  assert.equal(relativeSemitones(sa*2,sa),12)
  assert.equal(relativeSemitones(null,sa),null)
})
test('G sharp bansuri rows show Indian swaras and Western octave labels',()=>{
  const rows=pitchGraphRows(8,4,true,-5,12)
  assert.equal(rows.find(r=>r.offset===0)?.western,'G♯4')
  assert.equal(rows.find(r=>r.offset===-5)?.swara,'Pa (lower)')
  assert.equal(rows.find(r=>r.offset===-5)?.western,'D♯4')
  assert.equal(rows.find(r=>r.offset===12)?.swara,'Sa (upper)')
  assert.equal(rows.find(r=>r.offset===12)?.western,'G♯5')
  assert.equal(rows.find(r=>r.offset===1)?.swara,'re')
  assert.equal(pitchGraphRows(0,5,false,0,2)[0].swara,'R₂/G₁')
})
test('chart range expands for notes outside the default flute register',()=>{
  assert.deepEqual(pitchGraphRange([]),{low:-5,high:17})
  assert.deepEqual(pitchGraphRange([{time:0,offset:-8.1},{time:1,offset:20.4}]),{low:-9,high:21})
})
test('pitch graph breaks the trace at silence and dropped frames',()=>{
  const segments=pitchGraphSegments([{time:0,offset:0},{time:.1,offset:.1},{time:.2,offset:null},{time:.3,offset:2},{time:1,offset:4}])
  assert.deepEqual(segments.map(s=>s.map(p=>p.offset)),[[0,.1],[2],[4]])
})
