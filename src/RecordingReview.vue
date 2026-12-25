<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, ref, shallowRef, watch } from 'vue'
import { analyzeRecording, targetAt, summarizeGuidedTone, type RecordingAnalysis, type TargetPoint } from './recordingAnalysis'

const props=defineProps<{audio:Blob;title?:string;targets?:TargetPoint[];tolerance?:number|null}>()
const player=ref<HTMLAudioElement|null>(null),canvas=ref<HTMLCanvasElement|null>(null)
const url=ref(''),analysis=shallowRef<RecordingAnalysis|null>(null),busy=ref(false),progress=ref(0),error=ref('')
const cursor=ref(0),duration=ref(0),loop=ref(false),loopStart=ref(0),loopEnd=ref(0)
let generation=0
function reset(){generation++;if(url.value)URL.revokeObjectURL(url.value);url.value=URL.createObjectURL(props.audio);analysis.value=null;error.value='';busy.value=false;cursor.value=0;duration.value=0;loop.value=false;loopStart.value=0;loopEnd.value=0}
watch(()=>props.audio,reset,{immediate:true})
onBeforeUnmount(()=>{generation++;if(url.value)URL.revokeObjectURL(url.value)})
const extension=computed(()=>props.audio.type.includes('mp4')?'m4a':props.audio.type.includes('ogg')?'ogg':'webm')
const durationShown=computed(()=>analysis.value?.duration??duration.value)
function metadata(){const d=player.value?.duration;if(d!==undefined&&Number.isFinite(d)){duration.value=d;loopEnd.value=d}}
function seek(t:number){const d=durationShown.value;if(!d)return;cursor.value=Math.min(d,Math.max(0,t));if(player.value)player.value.currentTime=cursor.value}
function update(){if(!player.value)return;cursor.value=player.value.currentTime;if(loop.value&&loopEnd.value>loopStart.value&&cursor.value>=loopEnd.value)seek(loopStart.value)}
function clickPlot(event:MouseEvent){const rect=(event.currentTarget as Element).getBoundingClientRect();seek((event.clientX-rect.left)/rect.width*durationShown.value)}
function selectLoop(){if(loopEnd.value<=loopStart.value)return;loop.value=true;seek(loopStart.value);void player.value?.play().catch(()=>{})}
async function run(){
  const id=++generation;busy.value=true;progress.value=0;error.value=''
  try{const value=await analyzeRecording(props.audio,p=>{if(id===generation)progress.value=p});if(id!==generation)return;analysis.value=value;duration.value=value.duration;if(!loopEnd.value)loopEnd.value=value.duration;await nextTick();draw()}
  catch{if(id===generation)error.value='Could not decode or analyze this recording. Playback and download are still available.'}
  finally{if(id===generation)busy.value=false}
}
const frame=computed(()=>{const a=analysis.value;if(!a)return undefined;return a.frames.reduce((best,f)=>Math.abs(f.at-cursor.value)<Math.abs(best.at-cursor.value)?f:best,a.frames[0])})
const db=(p:number,peak:number)=>Math.max(-70,10*Math.log10(Math.max(1e-15,p)/peak))
function draw(){
  const a=analysis.value,c=canvas.value;if(!a||!c)return
  c.width=a.frames.length;c.height=160;const ctx=c.getContext('2d');if(!ctx)return
  const image=ctx.createImageData(c.width,c.height)
  for(let x=0;x<c.width;x++)for(let y=0;y<c.height;y++){
    const freq=(1-y/(c.height-1))*a.maxHz,k=Math.min(a.frames[x].spectrum.length-1,Math.round(freq/a.binHz)),v=Math.max(0,1+db(a.frames[x].spectrum[k],a.peakPower)/70),i=(y*c.width+x)*4
    image.data[i]=Math.round(15+240*v*v);image.data[i+1]=Math.round(30+188*v);image.data[i+2]=Math.round(45+75*v);image.data[i+3]=255
  }
  ctx.putImageData(image,0,0)
}
const wave=computed(()=>analysis.value?.waveform.map((v,i)=>{const x=700*i/Math.max(1,analysis.value!.waveform.length-1);return 'M'+x.toFixed(1)+' '+(45-43*v.max).toFixed(1)+'V'+(45-43*v.min).toFixed(1)}).join(' ')??'')
const cursorX=computed(()=>durationShown.value?700*cursor.value/durationShown.value:0)
const pitchBounds=computed(()=>{const values=[...(analysis.value?.frames.flatMap(f=>f.frequency===null?[]:[f.frequency])??[]),...(props.targets?.map(t=>t.frequency)??[])].map(f=>Math.log2(f));return {lo:values.length?Math.min(...values)-0.1:7,hi:values.length?Math.max(...values)+0.1:10}})
const py=(hz:number)=>140-140*(Math.log2(hz)-pitchBounds.value.lo)/(pitchBounds.value.hi-pitchBounds.value.lo)
const px=(at:number)=>700*at/Math.max(.001,durationShown.value)
const pitchPath=computed(()=>{let previous=false;return analysis.value?.frames.map(f=>{if(f.frequency===null){previous=false;return ''}const p=(previous?'L':'M')+px(f.at).toFixed(2)+' '+py(f.frequency).toFixed(2);previous=true;return p}).join(' ')??''})
const expected=computed(()=>{const targets=props.targets??[];return targets.map((t,i)=>'M'+px(t.at).toFixed(2)+' '+py(t.frequency).toFixed(2)+'H'+px(Math.min(durationShown.value,targets[i+1]?.at??durationShown.value)).toFixed(2)).join(' ')})
const pitchTicks=computed(()=>Array.from({length:4},(_,i)=>2**(pitchBounds.value.lo+(pitchBounds.value.hi-pitchBounds.value.lo)*i/3)))
const spectrum=computed(()=>{const a=analysis.value,f=frame.value;if(!a||!f)return '';return Array.from(f.spectrum,(p,i)=>(i===0?'M':'L')+(700*i/Math.max(1,f.spectrum.length-1)).toFixed(2)+' '+(-2*db(p,a.peakPower)).toFixed(2)).join(' ')})
const guidedSummary=computed(()=>analysis.value?summarizeGuidedTone(analysis.value.frames,props.targets??[],props.tolerance??25):[])
const currentTarget=computed(()=>targetAt(props.targets??[],cursor.value))
const val=(v:number|null|undefined,unit:string)=>v===null||v===undefined?'—':v.toFixed(1)+unit
const clock=(n:number)=>Math.floor(n/60)+':'+String(Math.floor(n%60)).padStart(2,'0')
</script>
<template>
  <section class="audio-review">
    <div class="head"><h3>{{ title||'Recording' }}</h3><a :href="url" :download="'flute-recording.'+extension">Download audio</a></div>
    <audio ref="player" :src="url" controls preload="metadata" @loadedmetadata="metadata" @timeupdate="update" @ended="loop&&selectLoop()"></audio>
    <div class="head"><button v-if="!analysis" type="button" :disabled="busy" @click="run">{{ busy?'Analyzing '+Math.round(progress*100)+'%…':'Analyze recording' }}</button><span v-if="durationShown">{{ clock(cursor) }} / {{ clock(durationShown) }}</span></div>
    <p v-if="error" role="alert">{{ error }}</p>
    <div v-if="busy"><progress :value="progress" max="1"></progress><p>Analyzing pitch and frequency content locally.</p></div>
    <template v-if="analysis">
      <div class="metrics"><div><small>Harmonic / noise estimate</small><strong>{{ val(analysis.hnr,' dB') }}</strong><span>Higher generally means more tonal</span></div><div><small>High-frequency noise</small><strong>{{ val(analysis.hiss,'%') }}</strong><span>Non-harmonic 3–8 kHz energy</span></div><div><small>Detected pitch</small><strong>{{ val(analysis.pitchCoverage,'%') }}</strong><span>Includes pauses in denominator</span></div></div>
      <div class="plot"><div class="head"><h4>Waveform</h4><small>Click the plot to seek</small></div><svg viewBox="0 0 700 90" role="img" aria-label="Recording waveform" @click="clickPlot"><line x1="0" x2="700" y1="45" y2="45" stroke="#d6e0dc"/><path :d="wave" stroke="#527e73" stroke-width="1" fill="none"/><line :x1="cursorX" :x2="cursorX" y1="0" y2="90" stroke="#b05e35" stroke-width="2"/></svg></div>
      <div class="loop"><label>Loop start (s)<input type="number" min="0" :max="durationShown" step=".1" v-model.number="loopStart"></label><label>Loop end (s)<input type="number" min="0" :max="durationShown" step=".1" v-model.number="loopEnd"></label><button type="button" :disabled="loopEnd<=loopStart||loopStart<0||loopEnd>durationShown" @click="loop?loop=false:selectLoop()">{{loop?'Stop loop':'Play loop'}}</button></div>
      <div class="plot"><div class="head"><h4>Pitch over time</h4><small>Green: detected Hz · gray: guided target</small></div><div class="axis-plot"><div class="pitch-axis"><span v-for="tick in pitchTicks.slice().reverse()" :key="tick">{{ Math.round(tick) }} Hz</span></div><svg viewBox="0 0 700 140" preserveAspectRatio="none" role="img" aria-label="Detected pitch and guided target over time" @click="clickPlot"><g v-for="tick in pitchTicks" :key="tick"><line x1="0" x2="700" :y1="py(tick)" :y2="py(tick)" stroke="#e3ebe7"/></g><path :d="expected" fill="none" stroke="#8d9a96" stroke-width="2.5" stroke-dasharray="6 4"/><path :d="pitchPath" fill="none" stroke="#126c60" stroke-width="2"/><line :x1="cursorX" :x2="cursorX" y1="0" y2="140" stroke="#b05e35"/></svg></div><div class="time-axis"><span>0 s</span><span>{{ durationShown.toFixed(1) }} s</span></div><p>At cursor: {{ val(frame?.frequency,' Hz') }}<template v-if="currentTarget"> · target {{ currentTarget.label }} ({{ currentTarget.frequency.toFixed(1) }} Hz)</template></p></div>
      <div class="plot"><div class="head"><h4>Spectrogram</h4><small>Brighter = stronger frequency energy</small></div><div class="axis-plot"><div class="pitch-axis"><span>{{ (analysis.maxHz/1000).toFixed(1) }} kHz</span><span>{{ (analysis.maxHz/2000).toFixed(1) }} kHz</span><span>0 Hz</span></div><div class="canvas-wrap" @click="clickPlot"><canvas ref="canvas" aria-label="Frequency spectrogram"></canvas><span class="playhead" :style="{left:(cursorX/7)+'%'}"></span></div></div><div class="time-axis"><span>0 s</span><span>{{ durationShown.toFixed(1) }} s</span></div></div>
      <div class="plot"><div class="head"><h4>Spectrum near {{ cursor.toFixed(1) }} s</h4><small>Relative to recording peak (dB)</small></div><div class="axis-plot"><div class="pitch-axis"><span>0 dB</span><span>-35 dB</span><span>-70 dB</span></div><svg viewBox="0 0 700 140" preserveAspectRatio="none" role="img" aria-label="Power spectrum of selected time"><line x1="0" x2="700" y1="70" y2="70" stroke="#e3ebe7"/><path :d="spectrum" fill="none" stroke="#426aa6" stroke-width="1.4"/></svg></div><div class="time-axis"><span>0 Hz</span><span>{{ (analysis.maxHz/1000).toFixed(1) }} kHz</span></div><p>At cursor: harmonic/noise {{ val(frame?.hnr,' dB') }} · high-frequency noise {{ val(frame?.hiss,'%') }}</p></div>
      <div v-if="guidedSummary.length" class="plot"><h4>By guided note</h4><div class="table-scroll"><table><thead><tr><th>Target</th><th>Pitch in tune</th><th>Harmonic / noise</th><th>High-frequency noise</th></tr></thead><tbody><tr v-for="row in guidedSummary" :key="row.label"><td>{{ row.label }}</td><td>{{ row.accuracy.toFixed(0) }}%</td><td>{{ val(row.hnr,' dB') }}</td><td>{{ val(row.hiss,'%') }}</td></tr></tbody></table></div><p>Pitch accuracy uses voiced frames and your selected tolerance. Noise estimates use frames near the target note.</p></div>
      <p>These are approximate spectral estimates on detected notes, not a measurement of air leakage. Room noise, microphone position, harmonics, and tanpura bleed can affect them. Use headphones and compare recordings with the same setup.</p>
    </template>
  </section>
</template>
<style scoped>
.audio-review{display:grid;gap:12px;padding:14px;border:1px solid var(--line);border-radius:9px;min-width:0;background:white}.head{display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap}.audio-review h3,.audio-review h4{margin:0;color:#243c38;font-size:15px}.audio-review h3{font-size:17px}.audio-review p,.audio-review small,.audio-review span,.audio-review a{font-size:12px;color:var(--muted);margin:0}.audio-review a{color:var(--teal)}audio{width:100%}button{background:var(--teal);color:white;border:1px solid var(--teal);padding:8px 12px;border-radius:6px;font:inherit;font-size:13px}button:disabled{opacity:.5}progress{width:100%;accent-color:var(--teal)}.metrics{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px}.metrics>div{display:grid;gap:5px;background:#f5f8f7;padding:10px;border:1px solid var(--line);border-radius:7px}.metrics strong{font-size:22px;color:var(--teal)}.plot{border-top:1px solid var(--line);padding-top:10px;display:grid;gap:7px}.plot svg{width:100%;display:block;background:#f8faf9;cursor:crosshair}.axis-plot{display:grid;grid-template-columns:48px 1fr;min-height:120px}.pitch-axis{display:flex;flex-direction:column;justify-content:space-between;text-align:right;padding-right:6px}.axis-plot svg{height:140px}.time-axis{display:flex;justify-content:space-between;padding-left:48px}.canvas-wrap{position:relative;cursor:crosshair;background:#102532}.canvas-wrap canvas{width:100%;height:160px;display:block;image-rendering:pixelated}.playhead{position:absolute;top:0;bottom:0;width:2px;background:#fff}.loop{display:flex;gap:8px;align-items:end;flex-wrap:wrap}.loop label{display:grid;gap:3px;font-size:12px;color:var(--muted)}.loop input{width:90px;border:1px solid var(--line);border-radius:4px;padding:6px}.table-scroll{overflow:auto}.audio-review table{border-collapse:collapse;width:100%;font-size:12px;white-space:nowrap}.audio-review th,.audio-review td{padding:8px;border-bottom:1px solid var(--line);text-align:left}.audio-review th{color:var(--muted)}@media(max-width:550px){.metrics{grid-template-columns:1fr}.metrics>div{grid-template-columns:1fr auto}.metrics>div span{grid-column:1/-1}}
</style>