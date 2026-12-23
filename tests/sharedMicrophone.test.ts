import test from 'node:test'
import assert from 'node:assert/strict'
import { createRenderer, defineComponent, h, nextTick, provide, ref } from 'vue'
import { createMicrophonePitch, microphoneKey, useMicrophonePitch, useSiteMicrophone } from '../src/useMicrophonePitch.ts'

const renderer=createRenderer({
  createElement:()=>({}),createText:()=>({}),createComment:()=>({}),
  insert(){},remove(){},patchProp(){},setText(){},setElementText(){},
  parentNode:()=>null,nextSibling:()=>null,
})
function mockBrowser(getStream:()=>Promise<MediaStream>) {
  const descriptors=new Map(['navigator','window','AudioContext'].map(k=>[k,Object.getOwnPropertyDescriptor(globalThis,k)]))
  class FakeContext {
    state='suspended';sampleRate=44100
    async resume(){this.state='running'}
    async close(){this.state='closed'}
    createMediaStreamSource(){return {connect(){}}}
    createAnalyser(){return {fftSize:8192,frequencyBinCount:4096,smoothingTimeConstant:0,getFloatTimeDomainData(a:Float32Array){a.fill(0)}}}
  }
  Object.defineProperty(globalThis,'navigator',{configurable:true,value:{mediaDevices:{getUserMedia:getStream}}})
  Object.defineProperty(globalThis,'window',{configurable:true,value:{AudioContext:FakeContext}})
  Object.defineProperty(globalThis,'AudioContext',{configurable:true,value:FakeContext})
  return ()=>{for(const [name,descriptor] of descriptors){if(descriptor)Object.defineProperty(globalThis,name,descriptor);else Reflect.deleteProperty(globalThis,name)}}
}
function fakeStream() {
  let stops=0
  const track=Object.assign(new EventTarget(),{stop(){stops++},getSettings(){return {}}})
  return {stream:{getTracks:()=>[track],getAudioTracks:()=>[track]} as unknown as MediaStream, stops:()=>stops}
}
test('one microphone survives passive page changes and exercise completion',async()=>{
  const media=fakeStream();let requests=0
  const restore=mockBrowser(async()=>{requests++;return media.stream})
  const mic=createMicrophonePitch(()=>{})
  const page=ref('tuner')
  let passive:ReturnType<typeof useSiteMicrophone>|undefined
  let practice:ReturnType<typeof useMicrophonePitch>|undefined
  let frames=0,listens=0
  const Tuner=defineComponent({setup(){passive=useSiteMicrophone(true);return ()=>h('div')}})
  const Chart=defineComponent({setup(){passive=useSiteMicrophone();return ()=>h('div')}})
  const Exercise=defineComponent({setup(){practice=useMicrophonePitch(()=>{},false,()=>frames++,()=>listens++);return ()=>h('div')}})
  const app=renderer.createApp(defineComponent({setup(){provide(microphoneKey,mic);return ()=>h(page.value==='tuner'?Tuner:page.value==='chart'?Chart:Exercise)}}))
  try{
    app.mount({})
    await mic.start()
    assert.equal(requests,1);assert.equal(passive?.state.value,'listening')
    page.value='chart';await nextTick()
    assert.equal(passive?.state.value,'listening');assert.equal(media.stops(),0)
    page.value='practice';await nextTick()
    assert.equal(practice?.state.value,'idle')
    await practice!.start()
    assert.equal(listens,1);assert.equal(requests,1)
    mic.frame.value={frequency:415,timestamp:1,levelDbfs:-20}
    assert.equal(frames,1)
    practice!.stop()
    assert.equal(mic.state.value,'listening');assert.equal(media.stops(),0)
    mic.frame.value={frequency:415,timestamp:2,levelDbfs:-20}
    assert.equal(frames,1)
    await practice!.start()
    assert.equal(listens,2)
    mic.stop()
    assert.equal(practice?.state.value,'idle');assert.equal(media.stops(),1)
  }finally{app.unmount();mic.stop();restore()}
})
test('canceling shared permission request releases late-arriving stream',async()=>{
  const media=fakeStream()
  let resolve!:(stream:MediaStream)=>void
  const restore=mockBrowser(()=>new Promise(r=>{resolve=r}))
  const mic=createMicrophonePitch(()=>{})
  try{
    const pending=mic.start()
    assert.equal(mic.state.value,'requesting')
    mic.stop()
    resolve(media.stream)
    await pending
    assert.equal(mic.state.value,'idle');assert.equal(media.stops(),1)
  }finally{mic.stop();restore()}
})
