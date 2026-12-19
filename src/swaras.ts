export type Swara = { symbol: string; name: string; offset: number }

export const swaras: readonly Swara[] = [
  { symbol: 'S', name: 'Shadjam', offset: 0 },
  { symbol: 'R₁', name: 'Shuddha Rishabham', offset: 1 },
  { symbol: 'R₂', name: 'Chatushruti Rishabham', offset: 2 },
  { symbol: 'R₃', name: 'Shatshruti Rishabham', offset: 3 },
  { symbol: 'G₁', name: 'Shuddha Gandharam', offset: 2 },
  { symbol: 'G₂', name: 'Sadharana Gandharam', offset: 3 },
  { symbol: 'G₃', name: 'Antara Gandharam', offset: 4 },
  { symbol: 'M₁', name: 'Shuddha Madhyamam', offset: 5 },
  { symbol: 'M₂', name: 'Prati Madhyamam', offset: 6 },
  { symbol: 'P', name: 'Panchamam', offset: 7 },
  { symbol: 'D₁', name: 'Shuddha Dhaivatam', offset: 8 },
  { symbol: 'D₂', name: 'Chatushruti Dhaivatam', offset: 9 },
  { symbol: 'D₃', name: 'Shatshruti Dhaivatam', offset: 10 },
  { symbol: 'N₁', name: 'Shuddha Nishadam', offset: 9 },
  { symbol: 'N₂', name: 'Kaisiki Nishadam', offset: 10 },
  { symbol: 'N₃', name: 'Kakali Nishadam', offset: 11 },
]

export const pitchNames = ['C', 'C♯', 'D', 'E♭', 'E', 'F', 'F♯', 'G', 'A♭', 'A', 'B♭', 'B'] as const
export const families = [
  { syllable: 'Sa', name: 'Shadjam', count: 1 },
  { syllable: 'Ri', name: 'Rishabham', count: 3 },
  { syllable: 'Ga', name: 'Gandharam', count: 3 },
  { syllable: 'Ma', name: 'Madhyamam', count: 2 },
  { syllable: 'Pa', name: 'Panchamam', count: 1 },
  { syllable: 'Dha', name: 'Dhaivatam', count: 3 },
  { syllable: 'Ni', name: 'Nishadam', count: 3 },
] as const

export function noteAt(tonic: number, octave: number, offset: number) {
  const midi = (octave + 1) * 12 + tonic + offset
  const note = pitchNames[((midi % 12) + 12) % 12]
  const register = Math.floor(midi / 12) - 1
  return { note, octave: register, name: note + register, frequency: 440 * 2 ** ((midi - 69) / 12) }
}

export function namesAt(offset: number) {
  return offset === 12 ? ['S′'] : swaras.filter(s => s.offset === offset).map(s => s.symbol)
}
