<template>
  <section class="on-off-summary" aria-label="在场与不在场得失分">
    <h3>{{ title }}</h3>
    <p v-if="loading" class="status">正在加载历史比赛…</p>
    <template v-else-if="stats?.available">
      <p class="scope">{{ scope }}<span v-if="stats.games"> · 纳入 {{ stats.games }} 场</span><span v-if="stats.excludedGames"> · {{ stats.excludedGames }} 场记录未通过核对</span></p>
      <div class="table-scroll">
        <table>
          <thead><tr><th>时段</th><th>分钟</th><th>球队得分/min</th><th>球队丢分/min</th><th>净得分/min</th></tr></thead>
          <tbody>
            <tr><th>在场</th><td :title="`${stats.onSeconds.toFixed(3)} 秒`">{{ minutes(stats.onSeconds) }}</td><td>{{ value(stats.onForRate) }}<small>得 {{ stats.onFor }} 分</small></td><td>{{ value(stats.onAgainstRate) }}<small>失 {{ stats.onAgainst }} 分</small></td><td>{{ signed(stats.onNetRate) }}</td></tr>
            <tr><th>不在场</th><td :title="`${stats.offSeconds.toFixed(3)} 秒`">{{ minutes(stats.offSeconds) }}</td><td>{{ value(stats.offForRate) }}<small>得 {{ stats.offFor }} 分</small></td><td>{{ value(stats.offAgainstRate) }}<small>失 {{ stats.offAgainst }} 分</small></td><td>{{ signed(stats.offNetRate) }}</td></tr>
          </tbody>
        </table>
      </div>
      <p class="difference">在场与不在场净得分差：<strong>{{ signed(stats.netDifference) }}</strong> 分/min</p>
      <p v-if="Number.isFinite(stats.netDifference)" class="explanation">{{ signed(stats.onNetRate) }} −（{{ signed(stats.offNetRate) }}）≈ {{ signed(stats.netDifference) }}。正值表示在场时每分钟净得分更高；即使两个时段都在输分，也可能为正。</p>
      <p v-if="stats.offSeconds <= 0" class="status">全程在场，暂无离场对照。</p>
      <p v-else-if="stats.onSeconds < 600 || stats.offSeconds < 600" class="status">对照时段较短，数值容易波动。</p>
      <p class="explanation">统计全队得失分，分钟仅计开表时间；累计值按总得失分÷总分钟计算。不在场只取本人出场比赛中的替补时间，结果也会受到队友、对手和阵容影响。</p>
      <p class="explanation">所有计算使用原始分数和秒数，展示值分别四舍五入，直接相减可能有末位差异。</p>
      <p v-if="stats.warnings.length" class="record-warning">记录提醒：{{ stats.warnings.join('；') }}。</p>
    </template>
    <p v-else class="status">{{ stats?.reason || '暂无可核对的出场记录' }}</p>
    <div v-if="loadError" class="load-error">{{ loadError }} <el-button link type="primary" @click="$emit('retry')">重新加载</el-button></div>
  </section>
</template>

<script setup>
defineProps({ stats: { type: Object, default: null }, title: { type: String, default: '在场影响' }, scope: { type: String, default: '本场比赛' }, loading: Boolean, loadError: { type: String, default: '' } });
defineEmits(['retry']);
const value = n => Number.isFinite(n) ? n.toFixed(3) : '—';
const signed = n => {
  if (!Number.isFinite(n)) return '—';
  const rounded = Number(n.toFixed(3));
  return `${rounded > 0 ? '+' : ''}${rounded.toFixed(3)}`;
};
const minutes = seconds => (seconds / 60).toFixed(2);
</script>

<style scoped>
.on-off-summary { margin: 16px 0; padding: 16px; border: 1px solid #dcdfe6; border-radius: 8px; background: #fff; color: #303133; }
h3 { margin: 0 0 8px; font-size: 16px; }
.scope, .status, .explanation, .record-warning, .load-error { font-size: 12px; line-height: 1.7; color: #606266; margin: 8px 0; }
.table-scroll { overflow-x: auto; }
table { border-collapse: collapse; width: 100%; min-width: 440px; font-variant-numeric: tabular-nums; }
th, td { padding: 10px 8px; font-size: 13px; text-align: center; border-bottom: 1px solid #ebeef5; white-space: nowrap; }
thead { background: #f5f7fa; }
td small { display: block; margin-top: 4px; color: #606266; font-size: 11px; }
.difference { font-size: 14px; margin-bottom: 8px; }
.record-warning, .load-error { color: #996b16; }
</style>
