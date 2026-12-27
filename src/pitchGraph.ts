import {noteAt,swaras} from './swaras.ts'
import {hindustaniSwaras} from './instrument.ts'
export type PitchGraphSample={time:number;offset:number|null}
export function relativeSemitones(frequency:number|null,sa:number):number|null{
  return frequency!==null&&Number.isFinite(frequency)&&frequency>0&&Number.isFinite(sa)&&sa>0?12*Math.log2(frequency/sa):null
}
export function pitchGraphRange(samples:readonly PitchGraphSample[]){
  let low=-5,high=17
  for(const s of samples)if(s.offset!==null&&Number.isFinite(s.offset)){low=Math.min(low,Math.floor(s.offset));high=Math.max(high,Math.ceil(s.offset))}
  return {low,high}
}
export function pitchGraphRows(tonic:number,octave:number,bansuri:boolean,low:number,high:number){
  return Array.from({length:high-low+1},(_,i)=>{
    const offset=high-i,register=Math.floor(offset/12),position=((offset%12)+12)%12
    const labels=(bansuri?hindustaniSwaras:swaras).filter(s=>s.offset===position).map(s=>s.symbol).join('/')
    const suffix=register===-1?' (lower)':register===1?' (upper)':register===0?'':' ('+(register>0?'+':'')+register+' oct)'
    const name=noteAt(tonic,octave,offset).name
    const western=tonic===8?name.replace(/A♭|E♭|B♭/g,n=>n==='A♭'?'G♯':n==='E♭'?'D♯':'A♯'):name
    return {offset,swara:labels+suffix,western,isSa:position===0}
  })
}
/** Real time samples remain continuous in pitch rather than rounded to notes.
 * Break paths at silence and when the microphone produces no frames for a while. */
export function pitchGraphSegments(samples:readonly PitchGraphSample[]){
  const segments:{time:number;offset:number}[][]=[]
  let segment:{time:number;offset:number}[]=[]
  let previous:number|null=null
  for(const sample of samples){
    if(sample.offset===null||!Number.isFinite(sample.offset)||!Number.isFinite(sample.time)){
      if(segment.length)segments.push(segment);segment=[];previous=null;continue
    }
    if(previous!==null&&(sample.time-previous>.35||sample.time<previous)){if(segment.length)segments.push(segment);segment=[]}
    segment.push({time:sample.time,offset:sample.offset});previous=sample.time
  }
  if(segment.length)segments.push(segment)
  return segments
}
