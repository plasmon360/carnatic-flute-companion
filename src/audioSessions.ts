import type { TargetPoint } from './recordingAnalysis.ts'
import type { RhythmResult } from './rhythmAnalysis.ts'
import type { OrnamentResult } from './ornamentAnalysis.ts'
export type AudioSession={id:string;key:string;title:string;date:number;duration:number;audio:Blob;targets:TargetPoint[];tolerance:number|null;rhythm?:RhythmResult;ornament?:OrnamentResult}
function openDb():Promise<IDBDatabase>{
  return new Promise((resolve,reject)=>{const request=indexedDB.open('flute-audio-library-v1',1);request.onupgradeneeded=()=>request.result.createObjectStore('recordings',{keyPath:'id'});request.onsuccess=()=>resolve(request.result);request.onerror=()=>reject(request.error)})
}
async function run<T>(mode:IDBTransactionMode,fn:(store:IDBObjectStore)=>IDBRequest<T>):Promise<T>{
  const db=await openDb()
  try{return await new Promise<T>((resolve,reject)=>{const tx=db.transaction('recordings',mode),request=fn(tx.objectStore('recordings'));tx.oncomplete=()=>resolve(request.result);tx.onerror=()=>reject(tx.error);tx.onabort=()=>reject(tx.error)})}finally{db.close()}
}
export async function listAudioSessions(key:string){const all=await run('readonly',s=>s.getAll() as IDBRequest<AudioSession[]>);return all.filter(r=>r.key===key).sort((a,b)=>b.date-a.date)}
export async function saveAudioSession(session:AudioSession){await run('readwrite',s=>s.put(session))}
export async function removeAudioSession(id:string){await run('readwrite',s=>s.delete(id))}
