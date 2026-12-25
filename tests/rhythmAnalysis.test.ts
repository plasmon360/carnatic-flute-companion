import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import {buildRhythmSlots,buildTeentaalSlots,timingToleranceMs,rowTimingToleranceMs,scoreRhythm,pitchAttacks,type RhythmFrame} from '../src/rhythmAnalysis.ts'
const notes=[{frequency:440,label:'Sa',units:1},{frequency:493.88,label:'Re',units:1}]
const frames=(segments:[number,number,number][]):RhythmFrame[]=>Array.from({length:250},(_,i)=>{const at=i*.02;return {at,frequency:segments.find(([a,b])=>at>=a&&at<b)?.[2]??null,db:-25}})
describe('rhythm practice',()=>{
 it('stores the exact timing acceptance limits for each note duration',()=>{const slots=buildRhythmSlots([{...notes[0],units:1},{...notes[1],units:2}],1,120,4,0);const r=scoreRhythm(slots,[],1,120,4,'teentaal',60);assert.deepEqual(r.rows.map(x=>x.timingToleranceMs),[31.25,62.5]);assert.equal(rowTimingToleranceMs(r,0),31.25);assert.equal(rowTimingToleranceMs(r,1),62.5);assert.equal(timingToleranceMs(1),120)})
 it('estimates legacy saved timing limits from adjacent targets and tempo',()=>{const r=scoreRhythm(buildRhythmSlots([{...notes[0],units:2},notes[1]],1,120,4,0),[],1,120,4,'teentaal',60);r.rows.forEach(x=>delete x.timingToleranceMs);assert.equal(rowTimingToleranceMs(r,0),62.5);assert.equal(rowTimingToleranceMs(r,1),31.25)})

 it('fills an entire 16-beat cycle even for a single-note exercise',()=>{const slots=buildTeentaalSlots([notes[0]],1,50,1,0);assert.equal(slots.length,16);assert.equal(slots.at(-1)?.beat,16);assert.ok(Math.abs(slots.at(-1)!.at+slots.at(-1)!.duration-19.2)<1e-8)})
 it('fills multiple cycles at each subdivision, without an extra note',()=>{for(const sub of [1,2,4]){const slots=buildTeentaalSlots(notes,2,60,sub,4);assert.equal(slots.length,32*sub);assert.equal(slots.at(-1)!.at+slots.at(-1)!.duration,36);assert.equal(slots[16*sub].beat,17)}})
 it('loops uneven exercises and trims only the last note to the exact cycle boundary',()=>{const slots=buildTeentaalSlots([{...notes[0],units:3}],1,60,1,0);assert.deepEqual(slots.map(s=>s.duration),[3,3,3,3,3,1]);assert.equal(slots.at(-1)!.at+slots.at(-1)!.duration,16)})

 it('builds continuous note positions, including repetitions and subdivisions',()=>{const slots=buildRhythmSlots(notes,2,60,2,4);assert.deepEqual(slots.map(s=>s.at),[4,4.5,5,5.5]);assert.deepEqual(slots.map(s=>s.beat),[1,1.5,2,2.5])})
 it('separates pitch accuracy from timing',()=>{const slots=buildRhythmSlots(notes,1,60,1,1);const r=scoreRhythm(slots,frames([[1,1.9,440],[2.2,3,493.88]]),3,60,1,'teentaal',40);assert.deepEqual(r.rows.map(x=>x.timing),['on beat','late']);assert.equal(r.timingScore,50);assert.ok(r.pitchScore>70)})
 it('marks silent slots as missed',()=>{const r=scoreRhythm(buildRhythmSlots(notes,1,60,1,1),frames([]),3,60,1,'teentaal',40);assert.equal(r.timingScore,0);assert.equal(r.pitchScore,0);assert.equal(r.rows.every(x=>x.timing==='missed'),true)})
 it('does not award a sustained note multiple attacks',()=>{const r=scoreRhythm(buildRhythmSlots([notes[0]],2,60,1,1),frames([[1,3,440]]),3,60,1,'metronome',40);assert.deepEqual(r.rows.map(x=>x.timing),['on beat','missed']);assert.equal((pitchAttacks(frames([[1,1.8,440],[2,3,440]]))).length,2)})
 it('excludes incomplete slots and accounts for calibration',()=>{const r=scoreRhythm(buildRhythmSlots(notes,1,60,1,1),frames([[1.2,2.2,440]]),2.5,60,1,'teentaal',40,200);assert.equal(r.rows.length,1);assert.equal(r.complete,false);assert.equal(r.rows[0].offsetMs,0)})
})