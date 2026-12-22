import { defaultScale, sameScale, scalePitch, type FluteScale } from './fluteScale.ts'
import { hindustaniSwaras } from './instrument.ts'
import { swaras } from './swaras.ts'

export type HoleState = 'open' | 'closed' | 'partial'
export type RagaId = 'all' | 'bansuri-all' | 'bilawal' | 'shankarabharanam' | 'mayamalavagowla' | 'harikambhoji'
export const ragas: readonly { id: RagaId; name: string; symbols: readonly string[] }[] = [
  { id: 'bansuri-all', name: 'All 12 pitches', symbols: [] },
  { id: 'bilawal', name: 'Bilawal (shuddha swaras)', symbols: ['Sa','Re','Ga','Ma','Pa','Dha','Ni'] },
  { id: 'all', name: 'All 12 pitches', symbols: [] },
  { id: 'shankarabharanam', name: 'Shankarabharanam', symbols: ['S', 'R₂', 'G₃', 'M₁', 'P', 'D₂', 'N₃'] },
  { id: 'harikambhoji', name: 'Harikambhoji', symbols: ['S', 'R₂', 'G₃', 'M₁', 'P', 'D₂', 'N₂'] },
  { id: 'mayamalavagowla', name: 'Mayamalavagowla', symbols: ['S', 'R₁', 'G₃', 'M₁', 'P', 'D₁', 'N₃'] },
]

function holes(closed: number[], partial?: number, count=8): HoleState[] {
  return Array.from({ length: count }, (_, i) => i + 1 === partial ? 'partial' : closed.includes(i + 1) ? 'closed' : 'open')
}

// Typical Carnatic venu fingerings, numbered from the mouth hole.
// These are reference starting points, not a verified personal calibration.
// Sources: Aadishabdam playing techniques; Breathe Music Academy; T. S. Narayana Swamy.
const patterns = [
  { holes: holes([1,2]), air: 'Normal', reported: true },
  { holes: holes([1],2), air: 'Normal', reported: false },
  { holes: holes([1]), air: 'Normal', reported: true },
  { holes: holes([],1), air: 'Normal', reported: false },
  { holes: holes([]), air: 'Normal', reported: false },
  { holes: holes([2,3,4,5,6,7]), air: 'Faster', reported: false },
  { holes: holes([1,2,3,4,5],6), air: 'Faster', reported: false },
  { holes: holes([1,2,3,4,5]), air: 'Faster', reported: false },
  { holes: holes([1,2,3,4],5), air: 'Faster', reported: false },
  { holes: holes([1,2,3,4]), air: 'Faster', reported: false },
  { holes: holes([1,2,3]), air: 'Faster', reported: false },
  { holes: holes([1,2],3), air: 'Faster', reported: false },
  { holes: holes([1,2]), air: 'Faster', reported: false },
] as const

// Six primary finger holes, with any optional tuning hole left open.
const bansuriPatterns = [
  [3,0],[2,3],[2,0],[1,2],[1,0],[0,1],[0,0],
  [6,0],[5,6],[5,0],[4,5],[4,0],[3,0],
].map(([closed,partial],offset)=>({
  holes:holes(Array.from({length:closed},(_,i)=>i+1),partial||undefined,6),
  air:offset>=7?'Faster':'Normal',reported:false,
}))
export function isBansuriRaga(raga:RagaId){return raga==='bilawal'||raga==='bansuri-all'}
export function instrumentRagas(bansuri:boolean){return ragas.filter(r=>isBansuriRaga(r.id)===bansuri)}

export function fingeringCards(raga: RagaId, includeUpperSa: boolean = false, scale:FluteScale=defaultScale) {
  const selected = ragas.find(r => r.id === raga)!
  const bansuri=isBansuriRaga(raga)
  return (bansuri?bansuriPatterns:patterns).flatMap((pattern, offset) => {
    if (offset === 12 && !includeUpperSa) return []
    const symbols = offset === 12 ? [bansuri?'Sa′':'S′'] : (bansuri?hindustaniSwaras:swaras).filter(s => s.offset === offset && (raga === 'all' || raga === 'bansuri-all' || selected.symbols.includes(s.symbol))).map(s => s.symbol)
    if (!symbols.length) return []
    return [{
      ...pattern, reported:pattern.reported && sameScale(scale,defaultScale), offset, symbols,
      ...scalePitch(scale,offset),
    }]
  })
}

export function describeFingering(pattern: readonly HoleState[]) {
  const closed = pattern.flatMap((state,i) => state === 'closed' ? [i+1] : [])
  const partial = pattern.flatMap((state,i) => state === 'partial' ? [i+1] : [])
  const instructions = []
  if (closed.length) instructions.push('Close ' + (closed.length === 1 ? 'hole ' : 'holes ') + closed.join(', '))
  if (partial.length) instructions.push('Partly cover hole ' + partial.join(', '))
  if (!instructions.length) return pattern.length===8?'Open all eight holes.':'Open all six holes.'
  return instructions.join('. ') + '. Leave the rest open.'
}

// Wider than the standalone tuner, to make early practice feedback useful.
export const practiceToleranceCents = 15
export function matchFingeringPitch(frequency: number | null, raga: RagaId, includeUpperSa: boolean, scale:FluteScale=defaultScale) {
  if (frequency === null || !Number.isFinite(frequency) || frequency <= 0) return null
  const sa = scalePitch(scale)
  const offset = Math.round(12 * Math.log2(frequency / sa.frequency))
  const nearest = scalePitch(scale,offset)
  const cents = 1200 * Math.log2(frequency / nearest.frequency)
  const card = fingeringCards(raga, includeUpperSa,scale).find(c => c.offset === offset)
  const status = card ? 'matched' : offset === 12 && !includeUpperSa ? 'upper-hidden' : offset < 0 || offset > 12 ? 'outside-register' : 'outside-scale'
  const tuning = Math.abs(cents) <= practiceToleranceCents ? 'In tune' : cents < 0 ? 'Flat' : 'Sharp'
  return { frequency, nearest, cents, offset, card, status, tuning, inTune: tuning === 'In tune' }
}
