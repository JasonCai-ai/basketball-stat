<template>
  <section v-if="!hideUnrecorded || recorded" class="timeout-summary" aria-label="每节暂停统计">
    <h4>每节暂停次数</h4>
    <div class="table-wrap">
      <table>
        <thead><tr><th>队伍</th><th v-for="period in [1, 2, 3, 4]" :key="period" :class="{ current: period === currentPeriod }">第{{ period }}节</th><th>合计</th></tr></thead>
        <tbody><tr v-for="row in rows" :key="row.team"><th>{{ teamNames[row.team] || row.team }}</th><td v-for="period in [1, 2, 3, 4]" :key="period" :class="{ current: period === currentPeriod }">{{ row.periods[period] }}</td><td><strong>{{ row.total }}</strong></td></tr></tbody>
        <tfoot><tr><th>合计</th><td v-for="period in [1, 2, 3, 4]" :key="period">{{ rows.reduce((n, row) => n + row.periods[period], 0) }}</td><td>{{ rows.reduce((n, row) => n + row.total, 0) }}</td></tr></tfoot>
      </table>
    </div>
    <p>仅统计“记录暂停”按钮的手动记录，不从比赛停表次数推算。</p>
  </section>
</template>
<script setup>
import { computed } from 'vue';
import { summarizeTimeouts, isTimeoutRecord } from '../utils/timeouts.js';
const props = defineProps({ details: { type: Array, default: () => [] }, teamNames: { type: Object, default: () => ({}) }, currentPeriod: Number, hideUnrecorded: Boolean });
const rows = computed(() => summarizeTimeouts(props.details));
const recorded = computed(() => props.details.some(isTimeoutRecord));
</script>
<style scoped>
.timeout-summary { margin: 12px 0; color: #303133; }
h4 { margin: 0 0 8px; }
.table-wrap { overflow-x: auto; }
table { width: 100%; min-width: 360px; border-collapse: collapse; font-size: 13px; text-align: center; }
th, td { border: 1px solid #dcdfe6; padding: 8px; }
thead, tfoot { background: #f5f7fa; }
.current { background: #ecf5ff; }
p { color: #606266; font-size: 12px; margin: 8px 0 0; }
</style>
