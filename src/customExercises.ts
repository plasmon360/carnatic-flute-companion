export type CustomExerciseId=`custom-${string}`
export type CustomExercise={id:CustomExerciseId;name:string;degrees:number[]}
export const customExerciseKey='flute-custom-exercises-v1'
export function isCustomExercise(value:unknown):value is CustomExercise{
  if(!value||typeof value!=='object')return false
  const v=value as Partial<CustomExercise>
  return typeof v.id==='string'&&/^custom-[a-zA-Z0-9-]{1,100}$/.test(v.id)&&typeof v.name==='string'&&v.name.trim().length>0&&v.name.length<=60&&Array.isArray(v.degrees)&&v.degrees.length>=1&&v.degrees.length<=64&&v.degrees.every(d=>Number.isInteger(d)&&d>=-3&&d<=10)
}
export function readCustomExercises(storage:Pick<Storage,'getItem'>):CustomExercise[]{
  try{const raw=JSON.parse(storage.getItem(customExerciseKey)??'[]');return Array.isArray(raw)?raw.filter(isCustomExercise):[]}catch{return []}
}
export function saveCustomExercise(storage:Pick<Storage,'getItem'|'setItem'>,value:CustomExercise){
  if(!isCustomExercise(value))throw Error('Invalid custom exercise')
  const all=readCustomExercises(storage)
  if(all.some(e=>e.id===value.id))throw Error('Exercise ID already exists')
  const next=[...all,value]
  storage.setItem(customExerciseKey,JSON.stringify(next))
  return next
}
const names=['sa','re','ga','ma','pa','dha','ni']
export function degreeToken(degree:number):string{
  const name=['Sa','Re','Ga','Ma','Pa','Dha','Ni'][((degree%7)+7)%7]
  return name+(degree<0?'-':degree>=7?"'":'')
}
export function parseCustomDegrees(input:string):{degrees:number[];error:string}{
  const cleaned=input.trim().replace(/\b(lower|low)\s+(sa|re|ri|ga|ma|pa|dha|ni)\b/gi,'$2-').replace(/\b(upper|high)\s+(sa|re|ri|ga|ma|pa|dha|ni)\b/gi,"$2'").replace(/[′’]/g,"'").replace(/\u0323/g,'-')
  const tokens=cleaned.split(/[\s,;|→]+/).filter(Boolean)
  if(!tokens.length)return {degrees:[],error:'Add at least one note.'}
  if(tokens.length>64)return {degrees:[],error:'Use at most 64 notes per exercise.'}
  const degrees:number[]=[]
  for(const raw of tokens){
    const match=/^(sa|re|ri|ga|ma|pa|dha|ni)([-']?)$/i.exec(raw)
    if(!match)return {degrees:[],error:'Unknown note: '+raw+'. Use Sa, Re, Ga, Ma, Pa, Dha, Ni; - for lower, and apostrophe for upper.'}
    const note=match[1].toLowerCase().replace('ri','re')
    const d=names.indexOf(note)+(match[2]==='-'?-7:match[2]==="'"?7:0)
    if(d< -3||d>10)return {degrees:[],error:'Outside the supported range: '+raw+'. Choose lower Pa–Ni, middle Sa–Ni, or upper Sa–Ma.'}
    degrees.push(d)
  }
  return {degrees,error:''}
}
