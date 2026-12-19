import { myFlute } from './fluteAcoustics.ts'
import { noteAt, swaras } from './swaras.ts'

export type HoleState = 'open' | 'closed' | 'partial'
export type RagaId = 'all' | 'shankarabharanam' | 'mayamalavagowla'
export const ragas: readonly { id: RagaId; name: string; symbols: readonly string[] }[] = [
  { id: 'all', name: 'All 12 pitches', symbols: [] },
  { id: 'shankarabharanam', name: 'Shankarabharanam', symbols: ['S', 'R₂', 'G₃', 'M₁', 'P', 'D₂', 'N₃'] },
  { id: 'mayamalavagowla', name: 'Mayamalavagowla', symbols: ['S', 'R₁', 'G₃', 'M₁', 'P', 'D₁', 'N₃'] },
]

function holes(closed: number[], partial?: number): HoleState[] {
  return Array.from({ length: 8 }, (_, i) => i + 1 === partial ? 'partial' : closed.includes(i + 1) ? 'closed' : 'open')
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

export function fingeringCards(raga: RagaId, includeUpperSa: boolean = false) {
  const selected = ragas.find(r => r.id === raga)!
  return patterns.flatMap((pattern, offset) => {
    if (offset === 12 && !includeUpperSa) return []
    const symbols = offset === 12 ? ['S′'] : swaras.filter(s => s.offset === offset && (raga === 'all' || selected.symbols.includes(s.symbol))).map(s => s.symbol)
    if (!symbols.length) return []
    return [{
      ...pattern, offset, symbols,
      ...noteAt(myFlute.tonic, myFlute.octave, offset),
    }]
  })
}

export function describeFingering(pattern: readonly HoleState[]) {
  const closed = pattern.flatMap((state,i) => state === 'closed' ? [i+1] : [])
  const partial = pattern.flatMap((state,i) => state === 'partial' ? [i+1] : [])
  const instructions = []
  if (closed.length) instructions.push('Close ' + (closed.length === 1 ? 'hole ' : 'holes ') + closed.join(', '))
  if (partial.length) instructions.push('Partly cover hole ' + partial.join(', '))
  if (!instructions.length) return 'Open all eight holes.'
  return instructions.join('. ') + '. Leave the rest open.'
}
