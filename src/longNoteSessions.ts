import type { HoldAttempt } from './longNoteRepeat.ts'

export type PracticeSession = {
  id:string; startedAt:number; endedAt:number; instrument:string; note:string; frequency:number;
  targetMs:number; repetitions:number; attempts:HoldAttempt[]; audio:Blob|null
}
const dbName='flute-long-note-sessions-v1'
const table='sessions'
function openDb():Promise<IDBDatabase> {
  return new Promise((resolve,reject)=>{
    const req=indexedDB.open(dbName,1)
    req.onupgradeneeded=()=>{req.result.createObjectStore(table,{keyPath:'id'})}
    req.onsuccess=()=>resolve(req.result)
    req.onerror=()=>reject(req.error)
  })
}
async function transact<T>(mode:IDBTransactionMode,action:(store:IDBObjectStore)=>IDBRequest<T>):Promise<T> {
  const db=await openDb()
  try{
    return await new Promise<T>((resolve,reject)=>{
      const tx=db.transaction(table,mode)
      const request=action(tx.objectStore(table))
      tx.oncomplete=()=>resolve(request.result)
      tx.onerror=()=>reject(tx.error)
      tx.onabort=()=>reject(tx.error)
    })
  }finally{db.close()}
}
export async function listSessions():Promise<PracticeSession[]> {
  const sessions=await transact('readonly',store=>store.getAll() as IDBRequest<PracticeSession[]>)
  return sessions.sort((a,b)=>b.startedAt-a.startedAt)
}
export async function saveSession(session:PracticeSession) {await transact('readwrite',store=>store.put(session))}
export async function deleteSession(id:string) {await transact('readwrite',store=>store.delete(id))}

/** Record the shared microphone without controlling its tracks or playing it aloud. */
export function recordSessionAudio(stream:MediaStream) {
  const recorder=new MediaRecorder(stream)
  const chunks:Blob[]=[]
  const finished=new Promise<Blob|null>(resolve=>{
    recorder.ondataavailable=e=>{if(e.data.size)chunks.push(e.data)}
    recorder.onstop=()=>resolve(chunks.length?new Blob(chunks,{type:recorder.mimeType||chunks[0].type}):null)
    recorder.onerror=()=>resolve(null)
  })
  recorder.start(1000)
  return {stop:()=>{if(recorder.state!=='inactive')recorder.stop();return finished}}
}
