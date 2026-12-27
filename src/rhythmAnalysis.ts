import { createPitchTracker } from './pitchDetector.ts'
export type RhythmNote={frequency:number;label:string;units:number}
export type RhythmSlot={at:number;duration:number;frequency:number;label:string;beat:number}
export type RhythmFrame={at:number;frequency:number|null;db:number}
export type RhythmRow={label:string;beat:number;at:number;offsetMs:number|null;timing:'on beat'|'early'|'late'|'missed';pitchPercent:number;timingToleranceMs?:number}
export type RhythmResult={bpm:number;subdivision:number;cycle:'teentaal'|'metronome';pitchScore:number;timingScore:number;meanErrorMs:number|null;rows:RhythmRow[];complete:boolean}
export const teenTaalBols=['Dha','Dhin','Dhin','Dha','Dha','Dhin','Dhin','Dha','Dha','Tin','Tin','Ta','Ta','Dhin','Dhin','Dha']
export function buildRhythmSlots(notes:readonly RhythmNote[],repetitions:number,bpm:number,subdivision:number,start:number){
  const slots:RhythmSlot[]=[];let unit=0
  const unitSeconds=60/bpm/subdivision
  for(let rep=0;rep<repetitions;rep++)for(const note of notes){
    slots.push({at:start+unit*unitSeconds,duration:note.units*unitSeconds,frequency:note.frequency,label:note.label,beat:unit/subdivision+1})
    unit+=note.units
  }
  return slots
}
/** Fill exactly the requested number of 16-beat cycles, looping the exercise. */
export function buildTeentaalSlots(notes:readonly RhythmNote[],cycles:number,bpm:number,subdivision:number,start:number){
  const slots:RhythmSlot[]=[];let unit=0,index=0
  const limit=16*subdivision*cycles,unitSeconds=60/bpm/subdivision
  if(!notes.length||notes.some(n=>!Number.isFinite(n.units)||n.units<=0)||!Number.isFinite(limit)||limit<=0)return slots
  while(unit<limit){
    const note=notes[index++%notes.length],length=Math.min(note.units,limit-unit)
    slots.push({at:start+unit*unitSeconds,duration:length*unitSeconds,frequency:note.frequency,label:note.label,beat:unit/subdivision+1})
    unit+=length
  }
  return slots
}
const cents=(a:number,b:number)=>1200*Math.log2(a/b)
const close=(a:number,b:number)=>Math.abs(cents(a,b))<=80
/** Pitch changes or a new voiced onset after a brief release. Two observed frames
 * suppress isolated detector errors; same-pitch legato is not counted as a reattack. */
export function pitchAttacks(frames:readonly RhythmFrame[]){
  const attacks:{at:number;frequency:number}[]=[]
  let stable:number|null=null,pending:number|null=null,pendingAt=0,pendingCount=0,silent=0
  for(const frame of frames){
    const f=frame.frequency
    if(f===null){silent++;pending=null;pendingCount=0;if(silent>=2)stable=null;continue}
    silent=0
    if(stable!==null&&close(f,stable)){pending=null;pendingCount=0;continue}
    if(pending!==null&&close(f,pending))pendingCount++
    else{pending=f;pendingAt=frame.at;pendingCount=1}
    if(pendingCount>=2){attacks.push({at:pendingAt,frequency:pending!});stable=pending;pending=null;pendingCount=0}
  }
  return attacks
}
export function timingToleranceMs(durationSeconds:number){return Math.min(120,durationSeconds*250)}
/** Older sessions didn't store per-note tolerances; adjacent planned attacks give their duration. */
export function rowTimingToleranceMs(result:RhythmResult,index:number){
  const row=result.rows[index],next=result.rows[index+1]
  if(row.timingToleranceMs!==undefined)return row.timingToleranceMs
  const duration=next&&next.at>row.at?next.at-row.at:60/result.bpm/result.subdivision
  return timingToleranceMs(duration)
}
export function scoreRhythm(slots:readonly RhythmSlot[],frames:readonly RhythmFrame[],duration:number,bpm:number,subdivision:number,cycle:RhythmResult['cycle'],tolerance:number,offsetMs=0):RhythmResult{
  const eligible=slots.filter(s=>s.at+s.duration<=duration+0.025)
  const attacks=pitchAttacks(frames),used=new Set<number>(),rows:RhythmRow[]=[]
  const calibration=offsetMs/1000
  for(const slot of eligible){
    const matchWindow=Math.min(.35,slot.duration*.48)
    let best=-1,error=Infinity
    for(let i=0;i<attacks.length;i++){
      const attack=attacks[i],delta=attack.at-calibration-slot.at
      if(!used.has(i)&&Math.abs(delta)<=matchWindow&&close(attack.frequency,slot.frequency)&&Math.abs(delta)<Math.abs(error)){best=i;error=delta}
    }
    if(best>=0)used.add(best)
    const thresholdMs=timingToleranceMs(slot.duration),threshold=thresholdMs/1000
    const timing=best<0?'missed':Math.abs(error)<=threshold?'on beat':error<0?'early':'late'
    // Assess the interior of each fixed slot, not the neighboring attack transition.
    const edge=Math.min(.045,slot.duration*.15)
    const samples=frames.filter(f=>f.at-calibration>=slot.at+edge&&f.at-calibration<slot.at+slot.duration-edge)
    const pct=samples.length?100*samples.filter(f=>f.frequency!==null&&Math.abs(cents(f.frequency,slot.frequency))<=tolerance).length/samples.length:0
    rows.push({label:slot.label,beat:slot.beat,at:slot.at,offsetMs:best<0?null:Math.round(error*1000),timing,pitchPercent:Math.round(pct),timingToleranceMs:thresholdMs})
  }
  const matched=rows.flatMap(r=>r.offsetMs===null?[]:[Math.abs(r.offsetMs)])
  return {bpm,subdivision,cycle,pitchScore:rows.length?Math.round(rows.reduce((s,r)=>s+r.pitchPercent,0)/rows.length):0,timingScore:rows.length?Math.round(100*rows.filter(r=>r.timing==='on beat').length/rows.length):0,meanErrorMs:matched.length?Math.round(matched.reduce((a,b)=>a+b,0)/matched.length):null,rows,complete:eligible.length===slots.length}
}
export async function rhythmFrames(blob:Blob,onProgress?:(n:number)=>void){
  const context=new AudioContext()
  try{
    const decoded=await context.decodeAudioData(await blob.arrayBuffer())
    const factor=Math.max(1,Math.round(decoded.sampleRate/12000)),rate=decoded.sampleRate/factor
    const source=decoded.getChannelData(0),mono=new Float32Array(Math.floor(source.length/factor))
    for(let i=0;i<mono.length;i++){let v=0;for(let j=0;j<factor;j++)v+=source[i*factor+j];mono[i]=v/factor}
    const size=Math.round(rate*.075),half=Math.floor(size/2),hop=Math.max(1,Math.round(rate*.02)),frames:RhythmFrame[]=[]
    const tracker=createPitchTracker()
    for(let i=half;i<mono.length-half;i+=hop){
      const slice=mono.subarray(i-half,i-half+size)
      let power=0;for(const v of slice)power+=v*v
      const db=10*Math.log10(Math.max(1e-12,power/slice.length))
      const p=tracker.sample(db>-65?slice:null,rate,i/rate)
      frames.push({at:i/rate,frequency:p?.frequency??null,db})
      if(frames.length%64===0){onProgress?.(i/mono.length);await new Promise<void>(resolve=>setTimeout(resolve,0))}
    }
    onProgress?.(1)
    return {frames,duration:decoded.duration}
  }finally{await context.close()}
}
