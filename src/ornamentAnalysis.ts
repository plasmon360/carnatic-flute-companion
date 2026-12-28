import {createPitchTracker} from './pitchDetector.ts'
export type OrnamentKind='meend'|'andolan'|'gamak'
export type OrnamentSpec={kind:OrnamentKind;fromLabel:string;toLabel:string;fromHz:number;toHz:number;bpm:number;cycles:number;oscPerBeat:number;glideBeats?:number;glideMs?:number}
export type OrnamentFrame={at:number;frequency:number|null;db:number;hnr?:number|null}
export type OrnamentTrace={t:number;cents:number|null;db:number;hnr?:number|null}
export type OrnamentRep={index:number;coverage:number;startError:number|null;endError:number|null;direction:number|null;glideSeconds:number|null;overshoot:number|null;slopeVariation:number|null;glideVelocity?:number|null;glideAcceleration?:number|null;curveResidual?:number|null;glideCoverage?:number|null;glideLevelVariation?:number|null;harmonicClarity?:number|null;rate:number|null;excursion:number|null;periodVariation:number|null;levelVariation:number|null;modulationPeak:number|null;spectrum:{hz:number;power:number}[];trace:OrnamentTrace[]}
export type OrnamentResult={spec:OrnamentSpec;reps:OrnamentRep[];complete:boolean}
export const beatSeconds=(s:OrnamentSpec)=>60/s.bpm
export const spanCents=(s:OrnamentSpec)=>1200*Math.log2(s.toHz/s.fromHz)
export const endCents=(s:OrnamentSpec)=>s.kind==='meend'?spanCents(s):0
export const ornamentDuration=(s:OrnamentSpec)=>16*s.cycles*beatSeconds(s)
/** Missing duration means a legacy two-beat guide, preserving saved sessions. */
export const glideDuration=(s:OrnamentSpec)=>s.kind==='meend'?Math.min(2*beatSeconds(s),Math.max(.05,typeof s.glideMs==='number'&&Number.isFinite(s.glideMs)?s.glideMs/1000:(s.glideBeats??2)*beatSeconds(s))):2*beatSeconds(s)
export function ornamentTarget(s:OrnamentSpec,t:number):number|null{
  const beat=t/beatSeconds(s)
  if(beat<0||beat>=4)return null
  if(beat<1)return 0
  if(beat>=3)return endCents(s)
  const p=Math.min(1,(t-beatSeconds(s))/glideDuration(s))
  return s.kind==='meend'?spanCents(s)*p:spanCents(s)*(.5-.5*Math.cos(2*Math.PI*(beat-1)*s.oscPerBeat))
}
const mean=(x:number[])=>x.length?x.reduce((a,b)=>a+b,0)/x.length:null
const sd=(x:number[])=>{const m=mean(x);return m===null?null:Math.sqrt(x.reduce((a,b)=>a+(b-m)**2,0)/x.length)}
const round=(v:number|null,places=1)=>v===null?null:Number(v.toFixed(places))
const median=(x:number[])=>{const a=[...x].sort((a,b)=>a-b),n=a.length;return n? (a[Math.floor((n-1)/2)]+a[Math.ceil((n-1)/2)])/2:null}
const quantile=(x:number[],p:number)=>{const a=[...x].sort((a,b)=>a-b);return a.length?a[Math.round((a.length-1)*p)]:null}
export function smoothTrace(trace:readonly OrnamentTrace[]){
  return trace.map((p,i)=>{
    if(p.cents===null)return p
    const values:number[]=[]
    for(let j=Math.max(0,i-2);j<=Math.min(trace.length-1,i+2);j++){
      if(Math.abs(trace[j].t-p.t)>.026||trace[j].cents===null)continue
      if(trace.slice(Math.min(i,j),Math.max(i,j)+1).some(q=>q.cents===null))continue
      values.push(trace[j].cents!)
    }
    return {...p,cents:median(values)??p.cents}
  })
}
/** DFT of detrended, windowed pitch, not the raw audio. Missing frames are excluded.
 * The spectrum is only reported if there is enough voiced motion. */
export function modulationSpectrum(trace:readonly OrnamentTrace[]){
  const voiced=trace.filter(p=>p.cents!==null)
  if(voiced.length<30||voiced.length/Math.max(1,trace.length)<.85)return []
  const duration=trace.at(-1)!.t-trace[0].t
  if(duration<.8)return []
  const t0=trace[0].t,mt=mean(voiced.map(p=>p.t-t0))!,my=mean(voiced.map(p=>p.cents!))!
  const denom=voiced.reduce((v,p)=>v+(p.t-t0-mt)**2,0)
  const slope=denom?voiced.reduce((v,p)=>v+(p.t-t0-mt)*(p.cents!-my),0)/denom:0
  const data=voiced.map(p=>({t:p.t-t0,v:(p.cents!-my-slope*(p.t-t0-mt))*(.5-.5*Math.cos(2*Math.PI*(p.t-t0)/duration))}))
  if((sd(data.map(p=>p.v))??0)<8)return []
  const out:{hz:number;power:number}[]=[]
  for(let hz=.25;hz<=8.001;hz+=.125){let re=0,im=0;for(const p of data){const phase=2*Math.PI*hz*p.t;re+=p.v*Math.cos(phase);im+=p.v*Math.sin(phase)}out.push({hz,power:re*re+im*im})}
  const max=Math.max(...out.map(p=>p.power))
  return max>0?out.map(p=>({hz:p.hz,power:p.power/max})):[]
}
export function analyzeOrnament(spec:OrnamentSpec,frames:readonly OrnamentFrame[],recordingDuration:number,offset:number):OrnamentResult{
  const b=beatSeconds(spec),span=spanCents(spec),sign=Math.sign(span)||1,extent=Math.abs(span),reps:OrnamentRep[]=[]
  for(let i=0;i<spec.cycles*2;i++){
    const start=offset+i*8*b
    if(start+4*b>recordingDuration+.025)break
    const trace=smoothTrace(frames.filter(f=>f.at>=start&&f.at<start+4*b).map(f=>({t:f.at-start,cents:f.frequency!==null?1200*Math.log2(f.frequency/spec.fromHz):null,db:f.db,hnr:f.hnr})))
    const voiced=trace.filter(p=>p.cents!==null)
    const coverage=Math.round(100*voiced.length/Math.max(1,trace.length))
    const endpoint=(a:number,z:number,target:number)=>{const part=trace.filter(p=>p.t>=a&&p.t<z),values=part.flatMap(p=>p.cents===null?[]:[Math.abs(p.cents-target)]);return part.length&&values.length/part.length>=.5?round(median(values)):null}
    const motion=trace.filter(p=>p.t>=b&&p.t<3*b)
    const movement=motion.filter(p=>p.cents!==null)
    const enough=motion.length>0&&movement.length/motion.length>=.7
    let glideVelocity:number|null=null,glideAcceleration:number|null=null,curveResidual:number|null=null,glideCoverage:number|null=null,glideLevelVariation:number|null=null,harmonicClarity:number|null=null
    let direction:number|null=null,glideSeconds:number|null=null,overshoot:number|null=null,slopeVariation:number|null=null,rate:number|null=null,excursion:number|null=null,periodVariation:number|null=null,modulationPeak:number|null=null,spectrum:{hz:number;power:number}[]=[]
    if(enough&&spec.kind==='meend'){
      // Search the whole sounding phrase for the actual transition, not just
      // the target time. Require connected samples for a valid crossing.
      const search=trace.filter(p=>p.t>=.2*b&&p.t<3.8*b)
      const crossing=(level:number,after:number)=>{
        for(let j=1;j<search.length;j++){
          const a=search[j-1],c=search[j]
          if(a.cents===null||c.cents===null||c.t-a.t>.035||c.t<after)continue
          const v=a.cents*sign,w=c.cents*sign
          if(v<level&&w>=level)return a.t+(c.t-a.t)*(level-v)/(w-v)
        }
        return null
      }
      const first=crossing(extent*.1,-Infinity),last=first===null?null:crossing(extent*.9,first)
      if(first!==null&&last!==null&&last>first){
        const part=search.filter(p=>p.t>=first&&p.t<=last),valid=part.filter(p=>p.cents!==null)
        glideCoverage=part.length?round(100*valid.length/part.length):null
        const uninterrupted=part.length>=2&&valid.length===part.length&&part.every((p,j)=>!j||p.t-part[j-1].t<=.035)
        glideLevelVariation=round(sd(part.map(p=>p.db)))
        harmonicClarity=round(median(valid.flatMap(p=>p.hnr==null?[]:[p.hnr])))
        if(uninterrupted){
          glideSeconds=round(last-first,3)
          glideVelocity=round(extent*.8/(last-first))
          // Differences entirely within the detected glide, not stationary holds.
          let forward=0,back=0;const slopes:number[]=[],accels:number[]=[]
          for(let j=1;j<valid.length;j++){
            const a=valid[j-1],c=valid[j],d=(c.cents!-a.cents!)*sign
            if(d>0)forward+=d;else back-=d
            slopes.push(d/(c.t-a.t))
          }
          direction=forward+back>0?round(100*forward/(forward+back)):null
          slopeVariation=slopes.length>=3?round(sd(slopes)):null
          for(let j=1;j<slopes.length;j++)accels.push(Math.abs(slopes[j]-slopes[j-1])/(valid[j+1].t-valid[j-1].t)*2)
          glideAcceleration=accels.length>=3?round(median(accels)):null
          // Least-squares quadratic with fixed 10% and 90% endpoints.
          // Allows natural curvature without treating it as an error.
          if(valid.length>=5){
            const points=valid.map(p=>{const u=(p.t-first)/(last-first);return {basis:u*(1-u),res:p.cents!*sign-extent*(.1+.8*u)}})
            const denom=points.reduce((sum,p)=>sum+p.basis*p.basis,0)
            const k=denom?points.reduce((sum,p)=>sum+p.basis*p.res,0)/denom:0
            curveResidual=round(Math.sqrt(points.reduce((sum,p)=>sum+(p.res-k*p.basis)**2,0)/points.length))
          }
        }
      }
      // Overshoot includes the intended motion and settling, excluding isolated octave artifacts.
      const plausible=search.filter(p=>p.cents!==null&&p.cents*sign>=-extent-100&&p.cents*sign<=2*extent+100)
      overshoot=plausible.length?round(Math.max(0,...plausible.map(p=>p.cents!*sign-extent),...plausible.map(p=>-p.cents!*sign))):null
    }else if(enough){
      const values=movement.map(p=>p.cents!*sign),lo=quantile(values,.05),hi=quantile(values,.95)
      excursion=lo!==null&&hi!==null?round(hi-lo):null
      // Hysteresis across 25% and 75% of the exercise excursion rejects small jitter.
      let lowAt:number|null=null,highSeen=false;const periods:number[]=[],crossings:number[]=[]
      for(const p of motion){
        if(p.cents===null){lowAt=null;highSeen=false;continue}
        const v=p.cents*sign
        // Count complete low–high–low excursions and track upward crossings.
        if(v<=extent*.25){
          if(highSeen&&lowAt!==null&&p.t-lowAt>.08)periods.push(p.t-lowAt)
          if(lowAt===null||highSeen)lowAt=p.t
          highSeen=false
        }
        if(lowAt!==null&&!highSeen&&v>=extent*.75){highSeen=true;crossings.push(p.t)}
      }
      const observed=periods.length
      // Counting complete excursions in the fixed motion window gives a useful
      // rate even for one slow Andolan. Period CV describes threshold-crossing intervals.
      if(observed){rate=round(observed/(2*b),2);const intervals=crossings.slice(1).map((t,k)=>t-crossings[k]);periodVariation=intervals.length>=2?round(100*(sd(intervals)??0)/mean(intervals)!):null}
      spectrum=modulationSpectrum(motion)
      if(spectrum.length&&excursion!==null&&excursion>=extent*.25){const peak=spectrum.reduce((a,c)=>a.power>=c.power?a:c);modulationPeak=peak.hz}
    }
    reps.push({index:i+1,coverage,startError:endpoint(.2*b,.9*b,0),endError:endpoint(3.1*b,3.8*b,endCents(spec)),direction,glideSeconds,overshoot,slopeVariation,glideVelocity,glideAcceleration,curveResidual,glideCoverage,glideLevelVariation,harmonicClarity,rate,excursion,periodVariation,levelVariation:round(sd(voiced.map(p=>p.db))),modulationPeak,spectrum,trace:trace.filter((_,k)=>k%2===0)})
  }
  return {spec,reps,complete:reps.length===spec.cycles*2}
}
export function ornamentSummary(result:OrnamentResult){
  const reps=result.reps
  const endpoint=reps.flatMap(r=>[r.startError,r.endError].filter((v):v is number=>v!==null))
  return {coverage:round(mean(reps.map(r=>r.coverage))),endpointError:round(mean(endpoint)),direction:round(mean(reps.flatMap(r=>r.direction===null?[]:[r.direction]))),rate:round(mean(reps.flatMap(r=>r.rate===null?[]:[r.rate])),2),excursion:round(mean(reps.flatMap(r=>r.excursion===null?[]:[r.excursion])))}
}
export async function ornamentFrames(blob:Blob,onProgress?:(p:number)=>void,kind?:OrnamentKind){
  const ctx=new AudioContext()
  try{
    const audio=await ctx.decodeAudioData(await blob.arrayBuffer())
    const factor=Math.max(1,Math.round(audio.sampleRate/12000)),rate=audio.sampleRate/factor,source=audio.getChannelData(0),mono=new Float32Array(Math.floor(source.length/factor))
    for(let i=0;i<mono.length;i++){let sum=0;for(let j=0;j<factor;j++)sum+=source[i*factor+j];mono[i]=sum/factor}
    const size=Math.round(rate*(kind==='meend'?.040:.060)),half=Math.floor(size/2),hop=Math.max(1,Math.round(rate*.01)),frames:OrnamentFrame[]=[],tracker=createPitchTracker()
    for(let i=half;i+size-half<=mono.length;i+=hop){
      const window=mono.subarray(i-half,i-half+size);let sum=0;for(const v of window)sum+=v*v
      const db=10*Math.log10(Math.max(1e-12,sum/window.length))
      const p=tracker.sample(db>-65?window:null,rate,i/rate)
      // Periodic-to-aperiodic power estimate from lagged normalized autocorrelation.
      let hnr:number|null=null
      if(p&&kind==='meend'){
        const lag=rate/p.frequency,integer=Math.floor(lag),fraction=lag-integer
        let xy=0,xx=0,yy=0,mean=0
        for(const v of window)mean+=v/window.length
        for(let j=0;j+integer+1<window.length;j++){
          const x=window[j]-mean,y=window[j+integer]*(1-fraction)+window[j+integer+1]*fraction-mean
          xy+=x*y;xx+=x*x;yy+=y*y
        }
        const correlation=xy/Math.sqrt(xx*yy)
        if(Number.isFinite(correlation)&&correlation>0){const r=Math.min(.9999,correlation);hnr=10*Math.log10(r/(1-r))}
      }
      frames.push({at:i/rate,frequency:p?.frequency??null,db,hnr})
      if(frames.length%100===0){onProgress?.(i/mono.length);await new Promise<void>(resolve=>setTimeout(resolve,0))}
    }
    onProgress?.(1);return {frames,duration:audio.duration}
  }finally{await ctx.close()}
}
