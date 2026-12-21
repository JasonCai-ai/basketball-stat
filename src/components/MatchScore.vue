<template>
  <div class="match-score" :class="{ board: detail }">
    <template v-if="detail"><div class="paint left"></div><div class="paint right"></div></template>
    <div class="side home" :class="{ won: homeScore > awayScore }">
      <span>{{ home }}</span><strong>{{ homeScore }}</strong>
    </div>
    <span class="divider">∶</span>
    <div class="side away" :class="{ won: awayScore > homeScore }">
      <span>{{ away }}</span><strong>{{ awayScore }}</strong>
    </div>
  </div>
</template>
<script setup>
defineProps({
  home: {type:String, default:'红队'}, away: {type:String, default:'黑队'},
  homeScore:Number, awayScore:Number, detail:Boolean
});
</script>
<style scoped>
.match-score { display:grid; grid-template-columns:1fr 24px 1fr; align-items:center; padding:14px 0; }
.side { display:flex; align-items:center; justify-content:flex-end; gap:12px; min-width:0; }
.away { flex-direction:row-reverse; }
.side span { overflow-wrap:anywhere; font-size:14px; font-weight:600; }
.home span { color:var(--r); }
.side strong { font:800 32px/1 Arial,sans-serif; letter-spacing:-1px; min-width:1.65em; text-align:center; }
.won strong { position:relative; }
.won strong::after { content:''; position:absolute; bottom:-6px; left:25%; width:50%; height:3px; border-radius:3px; background:var(--hot); }
.divider { text-align:center; color:#a4adbb; font-size:23px; }
.court-shell .match-score.board { grid-template-columns:1fr 10% 1fr; padding:25px 10px; margin-bottom:14px; }
.board .side { gap:clamp(10px,3vw,42px); }
.board strong { font-size:clamp(36px,6vw,72px); }
.board span { color:white; font-size:clamp(16px,2.2vw,24px); }
.board .divider { color:var(--hot); font-size:30px; }
@media(max-width:550px) {
  .side { gap:6px; }
  .board .side { flex-direction:column-reverse; }
  .board { align-items:start; }
  .board .divider { line-height:36px; }
}
</style>
