<script setup lang="ts">
import { computed } from 'vue'
import { ladderState } from './swaraLadder'
type Rung = { offset:number; name:string; symbols:readonly string[] }
const props=defineProps<{rungs:readonly Rung[]; sequence:readonly Rung[]; accepted:number; previewIndex:number|null; active:boolean; release:boolean; progress:number}>()
const game=computed(()=>ladderState(props.sequence,props.accepted,props.previewIndex))
const nextNote=computed(()=>props.rungs.find(r=>r.offset===game.value.target))
const position=computed(()=>game.value.landed===null?-1:props.rungs.findIndex(r=>r.offset===game.value.landed))
const message=computed(()=>{
  if(props.previewIndex!==null)return 'Listen to the swaras!'
  if(game.value.finished)return 'You did it! Every note complete!'
  if(props.release&&props.active)return 'Take a breath, then play again.'
  if(!props.active)return 'Play the highlighted swara to help Kuromi hop!'
  if(game.value.direction==='up')return 'Hop up to the next swara!'
  if(game.value.direction==='down')return 'Hop down to the next swara!'
  if(game.value.direction==='same')return 'One more note on this step!'
  return 'Hold the highlighted note steady.'
})
</script>

<template>
  <section class="ladder-game" aria-label="Swara Ladder game">
    <div class="ladder-head"><h3>Kuromi’s Swara Ladder</h3><span class="game-stars" aria-label="Notes accepted">★ {{ game.count }} / {{ sequence.length }}</span></div>
    <div class="ladder-world" :style="{'--rung-count':rungs.length}">
      <div class="ladder-rails" aria-hidden="true"></div>
      <div v-for="(r,i) in rungs" :key="r.offset" class="rung" :class="{ 'rung-target':r.offset===game.target, 'rung-landed':r.offset===game.landed }" :style="{'--level':i}">
        <div class="rung-label"><strong>{{ r.symbols[0] }}</strong><span>{{ r.name }}</span></div>
        <div class="rung-bar"><span v-if="r.offset===game.target" class="rung-arrow" aria-label="Target">◀</span></div>
      </div>
      <div class="ladder-ground" aria-hidden="true"></div>
      <div class="mascot-position" :class="{'landed':position>=0,'celebrate':game.finished}" :style="{'--level':position}" aria-hidden="true">
        <div :key="game.count" class="mascot-hop">
          <!-- Original CSS-drawn fan illustration, not an external image or game sprite. -->
          <div class="kuromi">
            <i class="ear left"></i><i class="ear right"></i>
            <i class="hood"></i><i class="face"></i><i class="eye left"></i><i class="eye right"></i><i class="mouth"></i>
            <i class="skull"><b></b><b></b></i><i class="body"></i><i class="foot left"></i><i class="foot right"></i>
          </div>
        </div>
      </div>
      <span v-if="game.finished" class="celebration-stars" aria-hidden="true">✦ ✧ ★ ✧ ✦</span>
    </div>
    <div class="game-feedback" aria-live="polite">
      <strong v-if="game.finished">Fantastic! ★</strong>
      <strong v-else-if="nextNote">Next: {{ nextNote.symbols[0] }} · {{ nextNote.name }}</strong>
      <span>{{ message }}</span>
      <progress v-if="active&&!release" :value="progress" max="1" aria-label="Current note hold progress"></progress>
    </div>
  </section>
</template>

<style scoped>
.ladder-game{border:1px solid #d7c6eb;border-radius:12px;background:#f9f5ff;padding:12px;color:#40324f;min-width:0}
.ladder-head{display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap}.ladder-head h3{font-size:15px;margin:0;font-weight:750}.game-stars{color:#714c9f;background:#eee2ff;border-radius:20px;padding:4px 9px;font-weight:750;font-size:12px}
.ladder-world{--step:33px;--base:50px;position:relative;height:calc(var(--rung-count)*var(--step) + 95px);margin:9px 0;overflow:hidden;border-radius:9px;background:radial-gradient(ellipse at 86% 15%,#fff5f8 0%,transparent 48%),linear-gradient(#e9dcff,#f9edff 78%,#e4d5f4 78%);border:1px solid #e4d9f0}
.ladder-rails{position:absolute;left:42%;width:33%;bottom:var(--base);height:calc((var(--rung-count) - 1)*var(--step) + 14px);border-left:6px solid #a78bc4;border-right:6px solid #a78bc4;border-radius:6px 6px 0 0;box-sizing:border-box}
.rung{position:absolute;bottom:calc(var(--base) + var(--level)*var(--step));height:25px;left:0;right:0;display:flex;align-items:center;gap:8px;padding:0 8px}.rung-label{display:flex;align-items:center;gap:5px;width:39%;white-space:nowrap;justify-content:flex-end;font-size:13px}.rung-label strong{font-size:15px;color:#59416e}.rung-label span{font-size:11px;color:#695d79}.rung-bar{position:absolute;left:42%;width:33%;height:7px;bottom:0;border-radius:5px;background:#a78bc4;box-shadow:0 2px 0 #8b72a5}.rung-target .rung-label{color:#622eac;background:#fff;border-radius:6px;padding:3px 4px;box-shadow:0 0 0 1px #9562d2}.rung-target .rung-bar{background:#f6bf51;box-shadow:0 2px 0 #b88b35}.rung-arrow{position:absolute;right:-24px;top:-7px;color:#8750c0;font-size:16px}.rung-landed .rung-bar{background:#b87fde}.ladder-ground{position:absolute;bottom:17px;left:35%;width:48%;height:6px;background:#c7b3de;border-radius:50%}
.mascot-position{position:absolute;left:58.5%;bottom:calc(var(--base) + var(--level)*var(--step) + 5px);width:49px;height:50px;transform:translateX(-50%);transition:bottom .42s cubic-bezier(.24,.8,.35,1);pointer-events:none}.mascot-hop{width:100%;height:100%;animation:hop .42s ease-in-out}.mascot-position.celebrate .mascot-hop{animation:hop .45s ease-in-out 3}.kuromi{width:50px;height:50px;position:relative;filter:drop-shadow(0 2px 2px #64537545)}.kuromi i{display:block;position:absolute}.ear{width:17px;height:24px;background:#292532;border-radius:70% 60% 15% 15%;top:1px;z-index:1}.ear.left{left:5px;transform:rotate(-34deg)}.ear.right{right:5px;transform:rotate(34deg)}.ear:before{content:'';position:absolute;width:6px;height:6px;border-radius:50%;background:#292532;top:-2px;left:4px}.hood{width:42px;height:35px;left:4px;top:11px;background:#292532;border-radius:48% 48% 46% 46%;z-index:2}.face{width:32px;height:21px;left:9px;top:22px;background:#fff;border-radius:48% 48% 50% 50%;z-index:3}.eye{width:4px;height:7px;border-radius:60%;background:#292532;top:29px;z-index:4}.eye.left{left:15px;transform:rotate(-12deg)}.eye.right{right:15px;transform:rotate(12deg)}.mouth{width:7px;height:4px;left:22px;top:36px;border-bottom:1.5px solid #292532;border-radius:50%;z-index:4}.skull{width:14px;height:11px;background:#f3a9d1;top:13px;left:18px;border-radius:55% 55% 40% 40%;z-index:5}.skull:after{content:'';position:absolute;bottom:-2px;background:#f3a9d1;left:4px;width:6px;height:4px;border-radius:2px}.skull b{position:absolute;top:4px;width:3px;height:3px;border-radius:50%;background:#292532;left:3px}.skull b+b{left:auto;right:3px}.body{background:#fff;width:21px;height:14px;left:15px;bottom:0;border-radius:45%;border:2px solid #292532}.foot{width:10px;height:6px;background:#292532;bottom:0;border-radius:50%}.foot.left{left:11px}.foot.right{right:11px}
.celebration-stars{position:absolute;top:8px;right:8px;color:#a66b17;font-size:20px;animation:twinkle .8s ease-in-out 3}.game-feedback{display:grid;gap:4px;min-height:44px;font-size:12px}.game-feedback strong{color:#673a99;font-size:15px}.game-feedback progress{accent-color:#9464cb;width:100%;height:9px}
@keyframes hop{0%,100%{transform:translateY(0)}45%{transform:translateY(-12px)}}@keyframes twinkle{50%{opacity:.35;transform:scale(.9)}}@media(prefers-reduced-motion:reduce){.mascot-position{transition:none}.mascot-hop,.mascot-position.celebrate .mascot-hop,.celebration-stars{animation:none}}
</style>
