<script setup>
import { computed, ref } from 'vue';
import { Trophy, Download } from '@element-plus/icons-vue';
import { useAnnualStatsStore } from '../stores/annualStatsStore';
import { bestLineup, criteria } from '../utils/bestLineup.js';
import AnnualPlayerCard from './AnnualPlayerCard.vue';

import LineupPoster from './LineupPoster.vue';
import { tiers } from '../courtside/lineupPoster.js';

const exporting = ref(false);
const props = defineProps({ year: { type: Number, required: true } });
const store = useAnnualStatsStore();
const index = ref(0);
const tier = computed(() => tiers[index.value]);
const result = computed(() => bestLineup(props.year, store.playerAnnualStats, store.gamesData));
const team = computed(() => result.value?.teams[index.value] ?? []);
const card = ref(null);
</script>

<template>
  <section v-if="result" class="awards" :style="{ '--light': tier.light, '--dark': tier.dark }">
    <div class="pitch">
      <header>
        <small>{{ year }} &nbsp; / &nbsp; {{ tier.title }}</small>
        <h2><el-icon><Trophy /></el-icon>年度最佳阵容</h2>
      </header>
      <div class="switch" role="group" aria-label="选择阵容">
        <button v-for="(item, i) in tiers" :key="item.name" :aria-pressed="i === index" @click="index = i">{{ item.name }}</button>
      </div>
      <div class="floor">
        <svg class="lines" viewBox="0 0 600 320" preserveAspectRatio="none" aria-hidden="true">
          <g fill="none" stroke="currentColor" stroke-width="1.6">
            <path d="M10 319V1H590V319ZM220 1V120H380V1M265 27H335M300 27V33M55 1V75C112 327 488 327 545 75V1"/>
            <circle cx="300" cy="42" r="9"/><circle cx="300" cy="120" r="55"/>
            <path d="M245 319a55 55 0 0 1 110 0"/>
          </g>
        </svg>
        <div v-for="position in ['锋线','后卫']" :key="position" class="unit">
          <button v-for="{ player, score } in team.filter(p => p.position === position)" :key="player.name"
            :aria-label="player.name + '的年度个人卡片'" @click="card = player">
            <svg class="kit" viewBox="0 0 86 92" aria-hidden="true">
              <path fill="currentColor" stroke="var(--light)" stroke-width="2" d="M16 6 30 2Q43 21 56 2L70 6Q68 31 83 35L77 49 74 47V88H12V47L9 49 3 35Q18 31 16 6Z"/>
              <path fill="none" stroke="#182337" stroke-width="3" d="M26 4Q43 29 60 4M21 6Q23 34 6 39M65 6Q63 34 80 39M13 82H73"/>
              <path fill="#101829" opacity=".14" d="M74 37V88H12V81L61 31Z"/>
              <text x="43" y="65" text-anchor="middle" fill="#121b2c" font-size="36" font-family="Arial,sans-serif" font-weight="900">{{ player.preferredNumber || '–' }}</text>
            </svg>
            <strong>{{ player.name }}</strong>
            <span>{{ position }} · {{ score.toFixed(2) }}</span>
          </button>
        </div>
      </div>
    </div>
    <div class="roster">
      <h3>{{ tier.name }}数据 <small>点击球员查看年度卡片</small>
        <button class="export" :disabled="!result.eligible" @click="exporting = true"><el-icon><Download /></el-icon>导出全部阵容</button>
      </h3>
      <div class="stat labels"><span>球员</span><span>出场</span><span>场均分</span><span>胜率</span><span>评选分</span></div>
      <button v-for="{ player, position, score } in team" :key="player.name" class="stat" @click="card = player">
        <span><small>{{ position }}</small>{{ player.name }}</span>
        <span>{{ player.gamesPlayed }}</span><span>{{ player.avgPoints.toFixed(1) }}</span>
        <span>{{ player.winRate.toFixed(1) }}%</span><b>{{ score.toFixed(2) }}</b>
      </button>
      <p v-if="team.length < 5">达标球员不足，空缺位置暂不补选。</p>
      <details>
        <summary>评选规则 <span>至少出场 {{ result.minimum }} 场 · {{ result.eligible }} 人达标</span></summary>
        <p>全年出勤率达到 50% 即可参评。每阵选 2 名后卫、3 名锋线，按各位置评选分从高到低依次入选。</p>
        <div v-for="item in criteria" :key="item.label" class="criterion">{{ item.label }}<b>{{ item.weight }}%</b></div>
        <p>各项在所有达标球员中按标准差换算，缺失项按平均水平计。评选分 = 50 + 15 × 加权标准分。仅使用当年数据，不加权近期表现，独立于战力值。</p>
      </details>
    </div>
    <LineupPoster v-if="exporting" :year="year" :teams="result.teams" :games="store.totalGames"
      @close="exporting = false" />
    <AnnualPlayerCard v-if="card" :player="card" :year="year" @close="card = null" />
  </section>
  <el-empty v-else :description="year + (store.totalGames ? ' 年暂无球员位置名单' : ' 年暂无比赛记录')" />
</template>

<style scoped>
.awards { display:grid; grid-template-columns:1.12fr 1fr; align-items:start; gap:24px; padding:20px; color:var(--text); }
.awards button { margin:0; padding:0; background:none; border:0; color:inherit; font:inherit; cursor:pointer; }
.pitch { text-align:center; position:relative; isolation:isolate; overflow:hidden; color:white; border-radius:14px; padding:24px 10px 14px; background:radial-gradient(ellipse at 50% -35%,#43526b,transparent 66%),linear-gradient(125deg,#111827,#1c2a42 60%,#10192c); }
.pitch::before { content:""; position:absolute; inset:0; z-index:-1; opacity:.18; background:linear-gradient(117deg,transparent 17%,var(--dark) 17.2%,transparent 32%),linear-gradient(-117deg,transparent 17%,var(--dark) 17.2%,transparent 32%),repeating-linear-gradient(90deg,#ffffff13 0 15px,transparent 15px 30px); }
header small { display:flex; justify-content:center; align-items:center; gap:12px; color:var(--light); font:bold 11px Arial; letter-spacing:2px; }
header small::before,header small::after { content:""; width:40px; height:1px; background:currentColor; opacity:.6; }
h2 { margin:6px 0 14px; display:flex; align-items:center; justify-content:center; gap:8px; font-size:25px; font-weight:850; letter-spacing:2px; color:white; }
h2::before { content:none; }
h2 i { color:var(--light); }
.switch { display:inline-flex; padding:4px; border-radius:10px; background:#080e1d99; }
.switch button { width:80px; height:32px; color:#c4cde0; border-radius:7px; }
.switch button[aria-pressed=true] { color:#111c30; background:linear-gradient(120deg,var(--light),var(--dark)); font-weight:800; }
.floor { position:relative; margin:18px auto 0; max-width:650px; padding:16px 0; }
.lines { position:absolute; inset:0; width:100%; height:100%; opacity:.16; z-index:-1; }
.unit { display:flex; justify-content:center; min-height:120px; }
.unit + .unit { margin-top:16px; }
.unit button { display:grid; justify-items:center; width:32%; line-height:1.4; text-shadow:0 2px 6px #000; }
.kit { text-shadow:none; color:var(--light); width:76px; filter:drop-shadow(0 5px 7px #0006); transition:transform .2s; }
.unit button:is(:hover,:focus-visible) .kit { transform:translateY(-4px); }
.unit strong { margin:5px 0 1px; font-size:18px; }
.unit span { font-size:12px; color:var(--light); }
.roster { min-width:0; }
h3 { margin:10px 0 18px; display:flex; align-items:center; justify-content:space-between; font-size:18px; }
button.export { display:inline-flex; align-items:center; gap:4px; padding:8px 10px; border-radius:8px; background:var(--hot); color:#18202d; font-size:13px; font-weight:650; }
button.export:hover { filter:brightness(1.06); }
button.export:disabled { opacity:.5; cursor:default; }
@media(max-width:400px) { h3 small { display:none; } }
h3 small,summary span { color:var(--quiet); font-weight:400; font-size:12px; }
.stat { display:grid; grid-template-columns:1.65fr .8fr 1fr 1fr 1fr; align-items:center; text-align:center; }
.stat span:first-child { display:flex; align-items:center; gap:6px; padding-left:8px; font-weight:650; }
.labels { height:38px; background:var(--soft); color:var(--quiet); font-size:12px; border-radius:6px; }
button.stat { height:58px; width:100%; border-bottom:1px solid var(--line); }
button.stat:hover { background:var(--soft); }
.stat small { color:var(--quiet); font-size:11px; font-weight:500; }
.stat b { justify-self:center; padding:3px 6px; border-radius:6px; color:var(--rust); background:var(--warm); }
details { margin-top:18px; padding:14px; border-radius:9px; background:var(--soft); font-size:13px; }
summary { cursor:pointer; font-weight:650; }
summary span { float:right; }
p { color:var(--quiet); line-height:1.7; margin:12px 0; }
.criterion { display:flex; justify-content:space-between; padding:4px 0; }
@media(max-width:960px) {
  .awards { grid-template-columns:1fr; padding:12px; gap:12px; }
}
@media(max-width:540px) {
  .awards { padding:8px; font-size:13px; }
  .pitch { padding:18px 3px 8px; }
  .kit { width:60px; }
  .unit { min-height:104px; }
  .unit strong { font-size:16px; }
  .floor { margin-top:12px; }
  .stat span:first-child { padding-left:3px; gap:3px; }
  button.stat { height:48px; }
  .stat b { padding:3px; }
  h3 { font-size:16px; margin:4px 2px 12px; }
}
</style>
