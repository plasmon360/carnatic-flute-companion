import { createPitchTracker } from './pitchDetector.ts'
export type TargetPoint={at:number;frequency:number;label:string}
export type AnalysisFrame={at:number;frequency:number|null;hnr:number|null;hiss:number|null;spectrum:Float32Array}
export type RecordingAnalysis={duration:number;frames:AnalysisFrame[];waveform:{min:number;max:number}[];binHz:number;maxHz:number;peakPower:number;hnr:number|null;hiss:number|null;pitchCoverage:number}

function downsample(source:Float32Array,factor:number){
  if(factor===1)return source
  const out=new Float32Array(Math.floor(source.length/factor))
  for(let i=0;i<out.length;i++){let sum=0;for(let j=0;j<factor;j++)sum+=source[i*factor+j];out[i]=sum/factor}
  return out
}
/** Radix-2 FFT, Hann-windowed power spectrum. */
export function powerSpectrum(samples:Float32Array){
  const n=samples.length,re=new Float64Array(n),im=new Float64Array(n)
  for(let i=0,j=0;i<n;i++){
    re[j]=samples[i]*(0.5-0.5*Math.cos(2*Math.PI*i/(n-1)))
    let bit=n>>1;while(j&bit){j^=bit;bit>>=1}j^=bit
  }
  for(let len=2;len<=n;len*=2){
    const theta=-2*Math.PI/len
    for(let i=0;i<n;i+=len)for(let j=0;j<len/2;j++){
      const k=i+j,l=k+len/2,c=Math.cos(theta*j),s=Math.sin(theta*j),r=re[l]*c-im[l]*s,t=re[l]*s+im[l]*c
      re[l]=re[k]-r;im[l]=im[k]-t;re[k]+=r;im[k]+=t
    }
  }
  const out=new Float32Array(n/2+1)
  for(let i=0;i<out.length;i++)out[i]=(re[i]**2+im[i]**2)/(n*n)
  return out
}
/** Spectral estimates, not a validated HNR or air-leak detector. */
export function tonalMetrics(power:Float32Array,binHz:number,frequency:number|null){
  if(!frequency)return {hnr:null,hiss:null}
  let harmonic=0,residual=0,high=0
  for(let i=Math.ceil(80/binHz);i<Math.min(power.length,Math.floor(8000/binHz)+1);i++){
    const hz=i*binHz,n=Math.round(hz/frequency),distance=Math.abs(hz-n*frequency)
    if(n>=1&&distance<=Math.max(2.5*binHz,hz*0.008))harmonic+=power[i]
    else{residual+=power[i];if(hz>=3000)high+=power[i]}
  }
  const total=harmonic+residual
  if(total<=1e-15)return {hnr:null,hiss:null}
  return {hnr:Math.max(-40,Math.min(60,10*Math.log10((harmonic+1e-15)/(residual+1e-15)))),hiss:100*high/total}
}
export function targetAt(points:readonly TargetPoint[],at:number){
  let result:TargetPoint|undefined
  for(const p of points){if(p.at>at)break;result=p}
  return result
}
export async function analyzeMono(data:Float32Array,sampleRate:number,progress?:(n:number)=>void):Promise<RecordingAnalysis>{
  const factor=Math.max(1,Math.round(sampleRate/24000)),rate=sampleRate/factor,mono=downsample(data,factor)
  const duration=data.length/sampleRate,n=4096,binHz=rate/n,maxHz=Math.min(8000,rate/2)
  const pitchFactor=Math.max(1,Math.round(rate/12000)),pitchRate=rate/pitchFactor
  const waveform=[]
  const cols=Math.min(700,Math.max(1,data.length))
  for(let i=0;i<cols;i++){
    const start=Math.floor(i*data.length/cols),end=Math.floor((i+1)*data.length/cols);let min=0,max=0
    for(let k=start;k<end;k++){min=Math.min(min,data[k]);max=Math.max(max,data[k])}
    waveform.push({min,max})
  }
  const stride=Math.max(0.12,duration/1000),count=Math.max(1,Math.ceil(duration/stride))
  const frames:AnalysisFrame[]=[];let peakPower=1e-15
  const tracker=createPitchTracker()
  for(let i=0;i<count;i++){
    const at=Math.min(duration,(i+0.5)*stride),start=Math.round(at*rate-n/2),window=new Float32Array(n)
    for(let j=0;j<n;j++)window[j]=mono[start+j]??0
    const pitch=tracker.sample(downsample(window,pitchFactor),pitchRate,at)?.frequency??null
    const power=powerSpectrum(window),spectrum=power.slice(0,Math.floor(maxHz/binHz)+1)
    for(const p of spectrum)peakPower=Math.max(peakPower,p)
    frames.push({at,frequency:pitch,...tonalMetrics(power,binHz,pitch),spectrum})
    if(i%16===0){progress?.(i/count);await new Promise<void>(resolve=>setTimeout(resolve,0))}
  }
  const voiced=frames.filter(f=>f.frequency!==null),mean=(v:number[])=>v.length?v.reduce((a,b)=>a+b,0)/v.length:null
  progress?.(1)
  return {duration,frames,waveform,binHz,maxHz,peakPower,hnr:mean(voiced.flatMap(f=>f.hnr===null?[]:[f.hnr])),hiss:mean(voiced.flatMap(f=>f.hiss===null?[]:[f.hiss])),pitchCoverage:100*voiced.length/frames.length}
}
export async function analyzeRecording(blob:Blob,progress?:(n:number)=>void){
  const context=new AudioContext()
  try{
    const decoded=await context.decodeAudioData(await blob.arrayBuffer())
    const mono=new Float32Array(decoded.length)
    for(let c=0;c<decoded.numberOfChannels;c++){const channel=decoded.getChannelData(c);for(let i=0;i<mono.length;i++)mono[i]+=channel[i]/decoded.numberOfChannels}
    return await analyzeMono(mono,decoded.sampleRate,progress)
  }finally{await context.close()}
}

/** Group by the expected note, using the actual self-paced target timeline. */
export function summarizeGuidedTone(frames:readonly AnalysisFrame[],targets:readonly TargetPoint[],tolerance:number){
  const groups=new Map<string,{label:string;voiced:number;inTune:number;hnr:number[];hiss:number[]}>()
  for(const frame of frames){
    const target=targetAt(targets,frame.at)
    if(!target||frame.frequency===null)continue
    const key=target.label+' '+target.frequency
    let row=groups.get(key)
    if(!row){row={label:target.label,voiced:0,inTune:0,hnr:[],hiss:[]};groups.set(key,row)}
    row.voiced++
    const cents=1200*Math.log2(frame.frequency/target.frequency)
    if(Math.abs(cents)<=tolerance)row.inTune++
    // Compare tone noise only when the detected pitch is reasonably near the intended note.
    if(Math.abs(cents)<=100){if(frame.hnr!==null)row.hnr.push(frame.hnr);if(frame.hiss!==null)row.hiss.push(frame.hiss)}
  }
  const mean=(v:number[])=>v.length?v.reduce((a,b)=>a+b,0)/v.length:null
  return [...groups.values()].map(r=>({label:r.label,accuracy:100*r.inTune/r.voiced,hnr:mean(r.hnr),hiss:mean(r.hiss)}))
}
