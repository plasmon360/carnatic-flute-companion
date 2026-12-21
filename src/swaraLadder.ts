// The mascot follows accepted exercise notes, not raw microphone readings.
export function ladderState(sequence: readonly {offset:number}[], accepted:number, previewIndex:number|null=null) {
  const count=Math.max(0,Math.min(sequence.length,Math.floor(accepted)))
  const landed=count>0?sequence[count-1].offset:null
  const next=count<sequence.length?sequence[count].offset:null
  const target=previewIndex===null?next:sequence[previewIndex]?.offset??null
  const direction=landed===null||next===null?'':next>landed?'up':next<landed?'down':'same'
  return {count,landed,target,direction,finished:sequence.length>0&&count===sequence.length}
}
