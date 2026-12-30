export type TonePoint={at:number;dbfs:number;cents:number|null;hnr:number|null;clipped:boolean}
export type ToneTrial={level:string;points:TonePoint[];duration:number}
export type ToneSummary={coverage:number;pitchError:number|null;absoluteError:number|null;level:number|null;hnr:number|null;hnrCoverage:number;levelRange:[number,number]|null;clipped:number}
const quantile=(values:number[],q:number)=>{const a=[...values].sort((x,y)=>x-y);if(!a.length)return null;const i=(a.length-1)*q,k=Math.floor(i);return a[k]+(a[Math.min(k+1,a.length-1)]-a[k])*(i-k)}
/** Lagged correlation on the same microphone frame as the RMS measurement.
 * HNR is an approximate periodic-to-aperiodic power ratio; pitch drift and
 * ambient tonal sound affect it. Not a calibrated acoustic measurement. */
export function estimateToneHnr(samples:Float32Array,rate:number,frequency:number){
 if(!Number.isFinite(frequency)||frequency<=0||!Number.isFinite(rate)||rate<=0)return null
 const lag=rate/frequency,k=Math.floor(lag),frac=lag-k
 if(k<1||samples.length-k-1<64)return null
 let mean=0;for(const x of samples)mean+=x/samples.length
 let xy=0,xx=0,yy=0
 for(let j=0;j+k+1<samples.length;j++){
  const x=samples[j]-mean,y=(1-frac)*samples[j+k]+frac*samples[j+k+1]-mean
  xy+=x*y;xx+=x*x;yy+=y*y
 }
 const corr=xy/Math.sqrt(xx*yy)
 if(!Number.isFinite(corr)||corr<=0)return null
 const r=Math.min(.9999,corr)
 return 10*Math.log10(r/(1-r))
}
/** Exclude attack and release, but count undetected or off-target frames in coverage. */
export function toneSummary(trial:ToneTrial):ToneSummary{
 const interior=trial.points.filter(p=>p.at>=500&&p.at<=trial.duration-300)
 const good=interior.filter(p=>p.cents!==null&&Math.abs(p.cents)<=150&&!p.clipped)
 const hnr=good.flatMap(p=>p.hnr===null?[]:[p.hnr])
 const levels=good.map(p=>p.dbfs),lo=quantile(levels,.25),hi=quantile(levels,.75)
 const minFrames=Math.max(1,Math.round((trial.duration-800)/100))
 return {coverage:Math.min(100,100*good.length/Math.max(minFrames,interior.length)),pitchError:quantile(good.map(p=>p.cents!),.5),absoluteError:quantile(good.map(p=>Math.abs(p.cents!)),.5),level:quantile(levels,.5),hnr:quantile(hnr,.5),hnrCoverage:good.length?100*hnr.length/good.length:0,levelRange:lo!==null&&hi!==null?[lo,hi]:null,clipped:interior.filter(p=>p.clipped).length}
}
/** Candidate range only when the trial contains enough in-register tone, reliable periodicity
 * and is reasonably in tune. Compare within an experiment; no universal HNR threshold. */
export function bestTone(trials:ToneTrial[]){
 const candidates=trials.map((trial,index)=>({trial,index,summary:toneSummary(trial)})).filter(x=>x.trial.duration>=4500&&x.summary.coverage>=70&&x.summary.hnrCoverage>=70&&x.summary.absoluteError!==null&&x.summary.absoluteError<=25&&x.summary.hnr!==null&&x.summary.clipped===0)
 return candidates.sort((a,b)=>b.summary.hnr!-a.summary.hnr!||a.summary.absoluteError!-b.summary.absoluteError!)[0]??null
}
