import {teenTaalBols} from './rhythmAnalysis.ts'
export const countInBeatOptions=[4,8,12,16] as const
export const defaultCountInBeats=8
export type RhythmClock={startAt:number;countInAt:number;stop:()=>void}
function hit(context:AudioContext,output:GainNode,at:number,frequency:number,length:number,level:number){
  const osc=context.createOscillator(),env=context.createGain()
  osc.type='sine';osc.frequency.setValueAtTime(frequency,at);osc.frequency.exponentialRampToValueAtTime(Math.max(45,frequency*.63),at+length)
  env.gain.setValueAtTime(.0001,at);env.gain.exponentialRampToValueAtTime(Math.max(.0002,level),at+.003);env.gain.exponentialRampToValueAtTime(.0001,at+length)
  osc.connect(env);env.connect(output);osc.start(at);osc.stop(at+length+.015)
}
export function startRhythmClock(context:AudioContext,bpm:number,cycle:'teentaal'|'metronome',volume:number,duration:number,count=defaultCountInBeats):RhythmClock{
  const beatSeconds=60/bpm,lead=.18
  const countAudio=context.currentTime+lead,startAudio=countAudio+count*beatSeconds
  const countInAt=performance.now()+lead*1000,startAt=countInAt+count*beatSeconds*1000
  const output=context.createGain();output.gain.value=Math.max(0,Math.min(1,volume))*.25;output.connect(context.destination)
  const totalBeats=Math.ceil(duration/beatSeconds-1e-8)
  let next=-count,stopped=false
  function schedule(){
    while(!stopped&&startAudio+next*beatSeconds<context.currentTime+.15&&next<totalBeats){
      const at=startAudio+next*beatSeconds
      if(at>=context.currentTime-.01){
        if(next<0||cycle==='metronome'){hit(context,output,at,next===0||next%4===0?1050:750,.065,.7)}
        else{
          const index=next%16,bol=teenTaalBols[index],bass=bol==='Dha'||bol==='Dhin'
          if(bass&&index<8||bass&&index>=12)hit(context,output,at,125,.19,index===0?.9:.55)
          hit(context,output,at,bol==='Tin'?1250:bol==='Ta'?920:850,.085,index===0?.72:.45)
        }
      }
      next++
    }
  }
  schedule();const timer=setInterval(schedule,25)
  return {startAt,countInAt,stop(){if(stopped)return;stopped=true;clearInterval(timer);output.disconnect()}}
}
