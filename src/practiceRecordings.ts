export type PracticeClip = { id:string; title:string; date:string; durationMs:number; blob:Blob }
export const recordingFormats=['video/webm;codecs=vp8,opus','video/webm','video/mp4'] as const
export function chooseRecordingFormat(supports:(format:string)=>boolean,preferMp4=false) {
  const formats=preferMp4?['video/mp4;codecs=avc1.42E01E,mp4a.40.2','video/mp4',...recordingFormats.filter(f=>f!=='video/mp4')]:recordingFormats
  return formats.find(supports)
}
export function recordingFilename(clip:Pick<PracticeClip,'date'|'title'|'blob'>) {
  const name=clip.title.replace(/[^a-zA-Z0-9-]+/g,'-').replace(/^-|-$/g,'')||'practice'
  return 'flute-'+name+'-'+clip.date.replace(/[^0-9TZ]/g,'')+'.'+(clip.blob.type.includes('mp4')?'mp4':'webm')
}

const dbName='carnatic-flute-recordings-v1'
function openDB():Promise<IDBDatabase> {
  return new Promise((resolve,reject)=>{
    if(!globalThis.indexedDB){reject(new Error('Browser storage unavailable'));return}
    const request=indexedDB.open(dbName,1)
    request.onupgradeneeded=()=>request.result.createObjectStore('clips',{keyPath:'id'})
    request.onsuccess=()=>resolve(request.result)
    request.onerror=()=>reject(request.error)
    request.onblocked=()=>reject(new Error('Recording storage is blocked'))
  })
}
async function transaction<T>(mode:IDBTransactionMode, action:(store:IDBObjectStore)=>IDBRequest<T>):Promise<T> {
  const db=await openDB()
  try {
    return await new Promise<T>((resolve,reject)=>{
      const tx=db.transaction('clips',mode)
      const request=action(tx.objectStore('clips'))
      tx.oncomplete=()=>resolve(request.result)
      tx.onerror=()=>reject(tx.error??request.error)
      tx.onabort=()=>reject(tx.error??new Error('Storage transaction cancelled'))
    })
  } finally {db.close()}
}
export async function loadRecordings(){return (await transaction<PracticeClip[]>('readonly',s=>s.getAll())).sort((a,b)=>b.date.localeCompare(a.date))}
export async function storeRecording(clip:PracticeClip){await transaction('readwrite',s=>s.put(clip))}
export async function deleteRecording(id:string){await transaction('readwrite',s=>s.delete(id))}
