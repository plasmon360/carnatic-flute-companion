<script setup lang="ts">
import {computed,ref} from 'vue'
import {beatSeconds,spanCents,endCents,ornamentTarget,glideDuration,type OrnamentSpec,type OrnamentTrace} from './ornamentAnalysis'
const props=defineProps<{spec:OrnamentSpec;trace?:OrnamentTrace[];cursor?:number|null}>()
const b=computed(()=>beatSeconds(props.spec)),span=computed(()=>spanCents(props.spec))
const fullRange=ref(false)
const values=computed(()=>[0,span.value,...(props.trace??[]).flatMap(p=>p.cents===null?[]:[p.cents])])
const low=computed(()=>Math.min(0,span.value,...(fullRange.value?values.value:[]))-50),high=computed(()=>Math.max(0,span.value,...(fullRange.value?values.value:[]))+50)
const omitted=computed(()=>(props.trace??[]).filter(p=>p.cents!==null&&(p.cents<low.value||p.cents>high.value)).length)
const ticks=computed(()=>{const out:number[]=[];for(let n=Math.ceil(low.value/50)*50;n<=high.value;n+=50)if(Math.abs(n)>15&&Math.abs(n-span.value)>15)out.push(n);return out.filter((_,i)=>out.length<=14||i%Math.ceil(out.length/14)===0)})
const visible=(p:OrnamentTrace)=>p.cents!==null&&p.cents>=low.value&&p.cents<=high.value
const x=(t:number)=>104+470*t/(4*b.value),y=(c:number)=>22+176*(high.value-c)/(high.value-low.value)
const guide=computed(()=>[...Array.from({length:161},(_,i)=>Math.min(4*b.value-.00001,i*4*b.value/160)),b.value,b.value+glideDuration(props.spec)].sort((a,b)=>a-b).map(t=>x(t)+','+y(ornamentTarget(props.spec,t)??endCents(props.spec))).join(' '))
const lines=computed(()=>{const paths:string[]=[];let current:string[]=[],last=-Infinity;for(const p of props.trace??[]){if(!visible(p)||p.t-last>.08){if(current.length)paths.push(current.join(' '));current=[]}if(visible(p))current.push(x(p.t)+','+y(p.cents!));last=p.t}if(current.length)paths.push(current.join(' '));return paths})
</script>
<template>
  <div class="contour-chart">
    <div v-if="trace" class="legend"><label><input type="checkbox" v-model="fullRange"> Show full pitch range</label><span v-if="omitted">{{ omitted }} out-of-range samples hidden from zoom (not corrected)</span></div>
    <svg viewBox="0 0 600 248" role="img" aria-label="Pitch versus time, with reference ornament curve and measured flute pitch">
      <rect x="104" y="22" width="470" height="176" fill="#f8fbf9"/>
      <rect :x="x(b)" y="22" :width="x(b+glideDuration(spec))-x(b)" height="176" fill="#e9f2ed"/>
      <g v-for="(name,i) in ['Start',spec.kind==='meend'?'Glide → settle':'Ornament','Settle']" :key="i"><text :x="x([.5,2,3.5][i]*b)" y="15" text-anchor="middle" font-size="10" fill="#52665e">{{ name }}</text></g>
      <g v-for="n in [0,1,2,3,4]" :key="n"><line :x1="x(n*b)" :x2="x(n*b)" y1="22" y2="198" stroke="#d1ded7" stroke-dasharray="3 3"/><text :x="x(n*b)" y="214" text-anchor="middle" font-size="11" fill="#52665e">{{ Number((n*b).toFixed(2)) }}</text></g>
      <g v-for="c in ticks" :key="'cent'+c"><line x1="104" x2="574" :y1="y(c)" :y2="y(c)" stroke="#e0e8e3"/><text x="98" :y="y(c)+3" text-anchor="end" font-size="9" fill="#64746a">{{ c>0?'+':'' }}{{ c }}¢</text></g>
      <g v-for="(c,i) in [0,span]" :key="i"><line x1="104" x2="574" :y1="y(c)" :y2="y(c)" stroke="#92a99e"/><text x="98" :y="y(c)+4" text-anchor="end" font-size="10" fill="#38594c">{{ i===0?spec.fromLabel:spec.toLabel }}</text></g>
      <polyline :points="guide" fill="none" stroke="#8a9c95" stroke-width="2" stroke-dasharray="5 4"/>
      <polyline v-for="(line,i) in lines" :key="i" :points="line" fill="none" stroke="#087d65" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/>
      <line v-if="cursor!==null&&cursor!==undefined&&cursor>=0&&cursor<=4*b" :x1="x(cursor)" :x2="x(cursor)" y1="22" y2="198" stroke="#b56b24" stroke-width="2"/>
      <text x="339" y="239" text-anchor="middle" font-size="11" fill="#52665e">Seconds from phrase start</text>
    </svg>
    <div class="legend"><span><i class="reference"/> Guide</span><span v-if="trace"><i/> Detected pitch</span><span>Shaded region = ornament</span></div>
  </div>
</template>
<style scoped>.contour-chart{border:1px solid var(--line);border-radius:7px;background:white;padding:8px;overflow-x:auto}.contour-chart svg{width:100%;min-width:450px;display:block}.legend{display:flex;gap:12px;flex-wrap:wrap;color:var(--muted);font-size:11px}.legend span{display:flex;align-items:center;gap:5px}.legend i{width:19px;height:2px;background:#087d65;display:inline-block}.legend i.reference{background:none;border-top:2px dashed #8a9c95}</style>