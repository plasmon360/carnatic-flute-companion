// Traditional Sarali Varisai patterns (one choice of the 14-exercise sequence).
// Each line is an eight-unit Adi Tala cycle at first speed. "." extends
// the previous note without a new attack; U means upper Sa.
export type SaraliId = `sarali-${1|2|3|4|5|6|7|8|9|10|11|12|13|14}`
const up = 'SRGMPDNU'
const down = 'UNDPMGRS'
const lines = [
  [up, down],
  ['SRSRSRGM', up, 'UNUNUNDP', down],
  ['SRGSRGSR', up, 'UNDUNDUN', down],
  ['SRGMSRGM', up, 'UNDPUNDP', down],
  ['SRGMP.SR', up, 'UNDPM.UN', down],
  ['SRGMPDSR', up, 'UNDPMGUN', down],
  ['SRGMPDN.', up, 'UNDPMGR.', down],
  ['SRGMPMGR', up, 'UNDPMPDN', down],
  ['SRGMPMDP', up, 'UNDPMPGM', down],
  ['SRGMP.GM', 'P...P...', 'GMPDNDPM', 'GMPGMGRS'],
  ['U.NDN.DP', 'D.PMP.P.', 'GMPDNDPM', 'GMPGMGRS'],
  ['UUNDNNDP', 'DDPMP.P.', 'GMPDNDPM', 'GMPGMGRS'],
  ['SRGRG.GM', 'PMP.DPD.', 'MPDPDNDP', 'MPDPMGRS'],
  ['SRGMP.P.', 'DDP.MMP.', 'DNU.UNDP', down],
] as const
export const saraliExercises = lines.map((row,i)=>({
  id: ('sarali-'+(i+1)) as SaraliId,
  name: 'Sarali Varisai '+(i+1),
  lines: row,
}))
export function parseSarali(lines: readonly string[]) {
  const notes: { degree:number; units:number; startUnit:number; line:number; column:number }[] = []
  let startUnit=0
  for (const [line, pattern] of lines.entries()) {
    if (pattern.length!==8 || pattern[0]==='.') throw new Error('Invalid eight-unit Sarali line: '+pattern)
    for (const [column,char] of [...pattern].entries()) {
      if (char==='.') notes[notes.length-1].units++
      else {
        const degree='SRGMPDNU'.indexOf(char)
        if (degree<0) throw new Error('Invalid swara: '+char)
        notes.push({degree,units:1,startUnit,line,column})
      }
      startUnit++
    }
  }
  return notes
}
