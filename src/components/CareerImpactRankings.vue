<template>
  <div class="career-rankings">
    <div class="scope">
      <span>全部已收录普通比赛 · {{ status.years.join('、') }} 年 · 已加载 {{ status.loaded }}/{{ status.total }} 场 · {{ allRows.length }} 人</span>
      <el-button v-if="status.error" link type="primary" @click="$emit('retry')">重试补全数据</el-button>
    </div>
    <p v-if="status.error" class="data-warning">{{ status.error }}；暂不展示全员名次。</p>
    <p class="explanation">净影响＝在场净得分/min − 不在场净得分/min。小样本仍参与排名；净影响反映同场对照，也受队友和对手影响。</p>
    <el-table :data="rows" v-loading="loading" stripe border size="small" :default-sort="{ prop: 'impactValue', order: 'descending' }" style="width: 100%">
      <el-table-column label="名次" width="65" align="center" fixed>
        <template #default="{ row }">{{ complete ? row.impactRank ?? '—' : '—' }}</template>
      </el-table-column>
      <el-table-column prop="name" label="球员" width="90" align="center" fixed>
        <template #default="{ row }"><el-button link type="primary" @click="$emit('open', row.name)">{{ row.name }}</el-button></template>
      </el-table-column>
      <el-table-column prop="impactValue" label="生涯净影响/min" width="165" align="center" sortable>
        <template #header><el-tooltip :content="CAREER_IMPACT_DESCRIPTION" placement="top"><span tabindex="0">生涯净影响/min ⓘ</span></el-tooltip></template>
        <template #default="{ row }"><CareerImpactCell :stats="row" :complete="complete" @open="$emit('open', row.name)" /></template>
      </el-table-column>
      <el-table-column prop="onNetRate" label="在场净得分/min" width="145" align="center" sortable><template #default="{ row }">{{ signed(row.onNetRate) }}</template></el-table-column>
      <el-table-column prop="offNetRate" label="离场净得分/min" width="145" align="center" sortable><template #default="{ row }">{{ signed(row.offNetRate) }}</template></el-table-column>
      <el-table-column prop="games" label="样本场次" width="100" align="center" sortable />
      <el-table-column label="在场/离场分钟" width="170" align="center"><template #default="{ row }">{{ (row.onSeconds / 60).toFixed(1) }} / {{ (row.offSeconds / 60).toFixed(1) }}</template></el-table-column>
    </el-table>
    <p class="explanation">小样本：少于 5 场，或在场、离场任一不足 60 分钟。名次按三位小数并列、跳号，搜索不改变名次。</p>
  </div>
</template>

<script setup>
import { CAREER_IMPACT_DESCRIPTION } from '../utils/playerOnOff.js';
import CareerImpactCell from './CareerImpactCell.vue';
defineProps({ rows: { type: Array, default: () => [] }, allRows: { type: Array, default: () => [] }, status: { type: Object, required: true }, loading: Boolean, complete: Boolean });
defineEmits(['open', 'retry']);
const signed = n => {
  if (!Number.isFinite(n)) return '—';
  const rounded = Number(n.toFixed(3));
  return `${rounded > 0 ? '+' : ''}${rounded.toFixed(3)}`;
};
</script>

<style scoped>
.career-rankings { padding: 12px; background: #fff; border: 1px solid #dcdfe6; border-radius: 8px; min-width: 0; }
.scope { display: flex; justify-content: space-between; flex-wrap: wrap; gap: 8px; font-size: 12px; color: #606266; }
.explanation, .data-warning { font-size: 12px; line-height: 1.7; margin: 8px 0; color: #606266; }
.data-warning { color: #996b16; }
</style>
