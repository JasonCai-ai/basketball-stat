<template>
  <section class="board" aria-label="年度概览">
    <div class="paint left"></div><div class="paint right"></div>
    <div class="metric"><strong>{{ loading ? '—' : games }}</strong>比赛场次</div>
    <div class="season">
      <h1>{{ title }}</h1>
      <label>
        <select aria-label="选择年份" v-model="selectedYear" :disabled="loading">
          <option v-for="year in years" :key="year" :value="year">{{ year }} 年</option>
        </select>
        <el-icon><ArrowDown /></el-icon>
      </label>
    </div>
    <div class="metric"><strong>{{ loading ? '—' : players }}</strong>参与球员</div>
  </section>
</template>
<script setup>
import { ArrowDown } from '@element-plus/icons-vue';
const selectedYear = defineModel({ type: Number, required: true });
defineProps({ title: String, loading: Boolean, games: Number, players: Number, years: Array });
</script>
<style scoped>
.court-shell .board { text-align: center; margin-bottom: 14px; grid-template-columns: 1fr auto 1fr; }
.metric { font-size: 13px; color: #d4dce9; }
.metric strong { display: block; color: white; font: 800 clamp(42px,5vw,68px)/1 Arial; letter-spacing: -.04em; margin-bottom: 6px; }
h1 { font-size: clamp(19px,2vw,26px); margin: 0 0 8px; }
.season label { position: relative; display: inline-flex; align-items: center; }
.season select {
  appearance: none; cursor: pointer; border: none; border-radius: 8px;
  background: var(--hot); color: #24190f; margin: 0; padding: 8px 32px 8px 15px; font-weight: 650;
}
.season .el-icon { position: absolute; right: 10px; pointer-events: none; color: #24190f; }
@media(max-width:620px) {
  .court-shell .board { padding: 15px 0; margin-bottom: 8px; }
}
</style>
