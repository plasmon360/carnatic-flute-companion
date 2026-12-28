<script setup lang="ts">
import {computed} from 'vue'
import {beatSeconds,spanCents,endCents,ornamentTarget,type OrnamentSpec,type OrnamentTrace} from './ornamentAnalysis'
const props=defineProps<{spec:OrnamentSpec;trace?:OrnamentTrace[];cursor?:number|null}>()
const b=computed(()=>beatSeconds(props.spec)),span=computed(()=>spanCents(props.spec))
const values=computed(()=>[0,span.value,...(props.trace??[]).flatMap(p=>p.cents===null?[]:[p.cents])])
const low=computed(()=>Math.min(...values.value)-60),high=computed(()=>Math.max(...values.value)+60)
const x=(t:number)=>104+470*t/(4*b.value),y=(c:number)=>22+176*(high.value-c)/(high.value-low.value)
const guide=computed(()=>Array.from({length:161},(_,i)=>{const t=Math.min(4*b.value-.00001,i*4*b.value/160);return x(t)+','+y(ornamentTarget(props.spec,t)??endCents(props.spec))}).join(' '))
const lines=computed(()=>{const paths:string[]=[];let current:string[]=[],last=-Infinity;for(const p of props.trace??[]){if(p.cents===null||p.t-last>.08){if(current.length)paths.push(current.join(' '));current=[]}if(p.cents!==null)current.push(x(p.t)+','+y(p.cents));last=p.t}if(current.length)paths.push(current.join(' '));return paths})
</script>
<template>
  <div class="contour-chart">
    <svg viewBox="0 0 600 248" role="img" aria-label="Pitch versus time, with reference ornament curve and measured flute pitch">
      <rect x="104" y="22" width="470" height="176" fill="#f8fbf9"/>
      <rect :x="x(b)" y="22" :width="x(3*b)-x(b)" height="176" fill="#e9f2ed"/>
      <g v-for="(name,i) in ['Start','Ornament','Settle']" :key="i"><text :x="x([.5,2,3.5][i]*b)" y="15" text-anchor="middle" font-size="10" fill="#52665e">{{ name }}</text></g>
      <g v-for="n in [0,1,2,3,4]" :key="n"><line :x1="x(n*b)" :x2="x(n*b)" y1="22" y2="198" stroke="#d1ded7" stroke-dasharray="3 3"/><text :x="x(n*b)" y="214" text-anchor="middle" font-size="11" fill="#52665e">{{ Number((n*b).toFixed(2)) }}</text></g>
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