import {test} from 'node:test'
import assert from 'node:assert/strict'
import {ornamentTarget,ornamentDuration,glideDuration,analyzeOrnament,ornamentSummary,modulationSpectrum,type OrnamentSpec,type OrnamentFrame} from '../src/ornamentAnalysis.ts'
const spec:OrnamentSpec={kind:'meend',fromHz:415.3,toHz:466.16,fromLabel:'Sa',toLabel:'Re',bpm:60,cycles:1,oscPerBeat:1}
const frames=(s:OrnamentSpec,silence=false):OrnamentFrame[]=>Array.from({length:2000},(_,i)=>{const at=i*.01,t=(at-2)%8,guide=at>=2?ornamentTarget(s,t):null;return {at,frequency:!silence&&guide!==null?s.fromHz*2**(guide/1200):null,db:-22}})
test('one Teentaal cycle contains two four-beat phrases and two rests',()=>{assert.equal(ornamentDuration(spec),16);assert.equal(ornamentTarget(spec,0),0);assert.equal(ornamentTarget(spec,4),null);const r=analyzeOrnament(spec,frames(spec),18,2);assert.equal(r.reps.length,2);assert.equal(r.complete,true);assert.equal(r.reps[0].coverage,100)})
test('smooth meend measures accurate endpoints and mostly monotonic pitch',()=>{const r=analyzeOrnament(spec,frames(spec),18,2),p=r.reps[0];assert.equal(p.startError,0);assert.equal(p.endError,0);assert.ok(p.direction!==null&&p.direction>98);assert.ok(p.glideSeconds!==null&&Math.abs(p.glideSeconds-1.6)<.05);assert.equal(p.overshoot,0);assert.equal(ornamentSummary(r).coverage,100)})
test('descending glide is also scored in its intended direction',()=>{const s={...spec,fromHz:spec.toHz,toHz:spec.fromHz};const r=analyzeOrnament(s,frames(s),18,2);assert.ok(r.reps[0].direction!>98)})
test('controlled gamak detects excursion rate and modulation peak',()=>{const s={...spec,kind:'gamak' as const};const r=analyzeOrnament(s,frames(s),18,2),p=r.reps[0];assert.equal(p.rate,1);assert.ok(p.excursion!>185);assert.ok(Math.abs(p.modulationPeak!-1)<.3);assert.ok(p.spectrum.length>0)})
test('slow andolan measures one excursion over two beats',()=>{const s={...spec,kind:'andolan' as const,oscPerBeat:.5};assert.equal(analyzeOrnament(s,frames(s),18,2).reps[0].rate,.5)})
test('silence and incomplete phrases do not get invented measurements',()=>{const r=analyzeOrnament(spec,frames(spec,true),7,2);assert.equal(r.complete,false);assert.equal(r.reps.length,1);assert.equal(r.reps[0].coverage,0);assert.equal(r.reps[0].startError,null);assert.equal(r.reps[0].direction,null);assert.deepEqual(modulationSpectrum([]),[])})

test('half-beat guide scales with BPM and keeps legacy guide unchanged',()=>{
 const s={...spec,glideBeats:.5};
 assert.equal(glideDuration(s),.5);assert.equal(glideDuration({...s,bpm:120}),.25);assert.equal(glideDuration(spec),2);
 assert.ok(Math.abs(ornamentTarget(s,1.25)!-100)<1);
 assert.ok(Math.abs(ornamentTarget(s,1.5)!-200)<1);
 assert.equal(ornamentDuration(s),16);
 const p=analyzeOrnament(s,frames(s),18,2).reps[0];
 assert.ok(Math.abs(p.glideSeconds!-.4)<.03);assert.ok(Math.abs(p.glideVelocity!-400)<10);assert.ok(p.curveResidual!<1);
})
test('custom milliseconds are bounded by the two-beat window',()=>{
 assert.equal(glideDuration({...spec,bpm:120,glideMs:2000}),1);
 assert.equal(glideDuration({...spec,bpm:120,glideMs:300}),.3);
})
test('a dropout during the glide does not get a fabricated duration',()=>{
 const s={...spec,glideBeats:.5};
 const f=frames(s).map(p=>p.at>3.18&&p.at<3.32?{...p,frequency:null}:p)
 const p=analyzeOrnament(s,f,18,2).reps[0];
 assert.equal(p.glideSeconds,null);assert.ok(p.glideCoverage!<100)
})
