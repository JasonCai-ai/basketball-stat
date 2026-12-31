<template>
  <span v-if="loading" class="placeholder">加载中…</span>
  <el-tooltip v-else effect="dark" placement="top" :content="description">
    <div class="impact-cell">
      <el-button link :type="value > 0 ? 'success' : value < 0 ? 'danger' : 'info'" @click="$emit('open')">
        {{ formatted }}
      </el-button>
      <span v-if="stats?.games" class="sample">
        {{ complete ? rankText : '数据未齐' }} · {{ stats.games }}场
        <span v-if="stats.smallSample" class="small-sample">小样本</span>
      </span>
    </div>
  </el-tooltip>
</template>

<script setup>
import { computed } from 'vue';
const props = defineProps({ stats: { type: Object, default: null }, loading: Boolean, complete: Boolean, annualRank: Number });
const rankText = computed(() => {
  if (props.annualRank === undefined) return props.stats.impactRank ? `生涯 #${props.stats.impactRank}` : '生涯';
  return props.annualRank ? `年榜 #${props.annualRank}` : '生涯';
});
defineEmits(['open']);
const value = computed(() => props.stats?.impactValue);
const formatted = computed(() => Number.isFinite(value.value) ? `${value.value > 0 ? '+' : ''}${value.value.toFixed(3)}` : '—');
const description = computed(() => {
  const p = props.stats;
  if (!p?.available) return p?.reason || '暂无数据';
  if (!Number.isFinite(p.netDifference)) return '缺少不在场对照，暂不排名';
  const net = n => `${n > 0 ? '+' : ''}${n.toFixed(3)}`;
  return `在场净得分 ${net(p.onNetRate)}、离场 ${net(p.offNetRate)} 分/min；在场 ${(p.onSeconds / 60).toFixed(1)}、离场 ${(p.offSeconds / 60).toFixed(1)} 分钟。${p.excludedGames ? `已排除 ${p.excludedGames} 场无法核对的记录。` : ''}点击查看详情。`;
});
</script>

<style scoped>
.impact-cell { display: flex; flex-direction: column; align-items: center; gap: 2px; font-variant-numeric: tabular-nums; }
.impact-cell :deep(.el-button) { font-weight: 600; font-size: 15px; padding: 0; }
.sample, .placeholder { font-size: 11px; color: #606266; white-space: nowrap; }
.small-sample { color: #996b16; margin-left: 3px; }
</style>
