import { defaultScale, normalizeScale, readScale, scaleStorageKey, type FluteScale } from './fluteScale.ts'
import type { Swara } from './swaras.ts'
export type Instrument = 'bansuri' | 'venu'
export const instrumentKey = 'indian-flute-instrument-v1'
export const bansuriScaleKey = 'bansuri-flute-scale-v1'
export const bansuriDefaultScale:FluteScale = {tonic:0,octave:5}
export function readInstrument(storage:Pick<Storage,'getItem'>):Instrument {
  try{return storage.getItem(instrumentKey)==='venu'?'venu':'bansuri'}catch{return 'bansuri'}
}
export function instrumentScaleKey(instrument:Instrument) {return instrument==='bansuri'?bansuriScaleKey:scaleStorageKey}
export function readInstrumentScale(storage:Pick<Storage,'getItem'>,instrument:Instrument):FluteScale {
  if(instrument==='venu')return readScale(storage)
  try {const raw=storage.getItem(bansuriScaleKey);return raw?normalizeScale(JSON.parse(raw),bansuriDefaultScale):{...bansuriDefaultScale}}
  catch{return {...bansuriDefaultScale}}
}
export const hindustaniSwaras:readonly Swara[]=[
  {symbol:'Sa',name:'Sa (Shadja)',offset:0},
  {symbol:'re',name:'Komal Re',offset:1},
  {symbol:'Re',name:'Shuddha Re',offset:2},
  {symbol:'ga',name:'Komal Ga',offset:3},
  {symbol:'Ga',name:'Shuddha Ga',offset:4},
  {symbol:'Ma',name:'Shuddha Ma',offset:5},
  {symbol:'M+',name:'Tivra Ma',offset:6},
  {symbol:'Pa',name:'Pa (Pancham)',offset:7},
  {symbol:'dha',name:'Komal Dha',offset:8},
  {symbol:'Dha',name:'Shuddha Dha',offset:9},
  {symbol:'ni',name:'Komal Ni',offset:10},
  {symbol:'Ni',name:'Shuddha Ni',offset:11},
]
export const bilawalOffsets=[0,2,4,5,7,9,11,12] as const
