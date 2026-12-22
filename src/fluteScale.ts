import { noteAt, pitchNames } from './swaras.ts'

export type FluteScale = { tonic:number; octave:number }
export const defaultScale:FluteScale = {tonic:5,octave:5}
export const scaleOctaves = [3,4,5] as const
export const scaleStorageKey = 'carnatic-flute-scale-v1'
export function normalizeScale(value:unknown,fallback:FluteScale=defaultScale):FluteScale {
  if(value && typeof value==='object' && 'tonic' in value && 'octave' in value &&
    typeof value.tonic==='number' && Number.isInteger(value.tonic) && value.tonic>=0 && value.tonic<12 &&
    typeof value.octave==='number' && Number.isInteger(value.octave) && value.octave>=3 && value.octave<=5)
    return {tonic:value.tonic,octave:value.octave}
  return {...fallback}
}
export function scaleId(scale?:FluteScale) {
  const s=normalizeScale(scale)
  return s.octave+':'+s.tonic
}
export function sameScale(a?:FluteScale,b?:FluteScale) { return scaleId(a)===scaleId(b) }
export function scalePitch(scale?:FluteScale,offset=0) {
  const s=normalizeScale(scale)
  return noteAt(s.tonic,s.octave,offset)
}
export function readScale(storage:Pick<Storage,'getItem'>) {
  try{return normalizeScale(JSON.parse(storage.getItem(scaleStorageKey)??'null'))}
  catch{return {...defaultScale}}
}
export const scaleOptions=scaleOctaves.map(octave=>({octave,options:pitchNames.map((_,tonic)=>{
  const scale={tonic,octave}
  return {id:scaleId(scale),name:scalePitch(scale).name,scale}
})}))
