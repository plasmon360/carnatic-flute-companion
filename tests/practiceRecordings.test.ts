import {test} from 'node:test'
import assert from 'node:assert/strict'
import {chooseRecordingFormat, recordingFilename, loadRecordings, storeRecording, deleteRecording} from '../src/practiceRecordings.ts'
test('recording chooses a browser-supported video and audio container',()=>{
 assert.equal(chooseRecordingFormat(f=>f.startsWith('video/webm')),'video/webm;codecs=vp8,opus')
 assert.equal(chooseRecordingFormat(f=>f==='video/mp4'),'video/mp4')
 assert.equal(chooseRecordingFormat(()=>false),undefined)
})
test('download filenames include exercise and date, matching the recorded format',()=>{
 const clip={title:'Steady Sa · F5',date:'2026-12-21T02:10:10.123Z',blob:new Blob(['video'],{type:'video/mp4'})}
 assert.equal(recordingFilename(clip),'flute-Steady-Sa-F5-20261221T021010123Z.mp4')
 assert.match(recordingFilename({...clip,blob:new Blob(['video'],{type:'video/webm;codecs=vp8,opus'})}),/\.webm$/)
})
test('missing IndexedDB fails explicitly so recordings can be downloaded instead',async()=>{
 if(globalThis.indexedDB)return
 const clip={id:'1',title:'Steady Sa',date:'2026-12-21',durationMs:2000,blob:new Blob(['video'])}
 await assert.rejects(loadRecordings(),/storage unavailable/)
 await assert.rejects(storeRecording(clip),/storage unavailable/)
 await assert.rejects(deleteRecording('1'),/storage unavailable/)
})

test('shareable MP4 is preferred when available, with WebM fallback',()=>{
 assert.equal(chooseRecordingFormat(f=>f==='video/mp4'||f.startsWith('video/webm'),true),'video/mp4')
 assert.equal(chooseRecordingFormat(f=>f.startsWith('video/webm'),true),'video/webm;codecs=vp8,opus')
 assert.equal(chooseRecordingFormat(()=>true,true),'video/mp4;codecs=avc1.42E01E,mp4a.40.2')
 assert.equal(chooseRecordingFormat(()=>false,true),undefined)
})
