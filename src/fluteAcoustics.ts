import { noteAt } from './swaras.ts'

export const soundSpeed = 343 // metres per second, approximately at 20 °C
export const cmPerInch = 2.54
export const myFlute = {
  lengthInches: 16.5,
  firstOpenHoleInches: 8,
  boreInches: 0.5,
  tonic: 5,
  octave: 5,
} as const

export function effectiveLengthCm(frequency: number) {
  return 100 * soundSpeed / (2 * frequency)
}
export function idealFrequency(lengthCm: number) {
  return soundSpeed / (2 * lengthCm / 100)
}
export const fluteMeasurements = [
  { label: 'Overall length', inches: myFlute.lengthInches },
  { label: 'Blowing hole to hole 3', inches: myFlute.firstOpenHoleInches },
  { label: 'Internal bore diameter', inches: myFlute.boreInches },
].map(m => ({ ...m, cm: m.inches * cmPerInch }))

export const fluteComparison = [3, 4, 5, 6].map(octave => {
  const pitch = noteAt(myFlute.tonic, octave, 0)
  return { ...pitch, length: effectiveLengthCm(pitch.frequency) }
})
