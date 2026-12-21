<template>
  <div class="match-team-stats">
    <h3 class="team-title" :class="titleClass">{{ title }}</h3>

    <!-- PC 与手机统一用表格；手机端列宽超出时横向滚动 -->
    <el-table
      :data="players"
      stripe
      border
      size="small"
      style="width: 100%;"
    >
      <el-table-column prop="name" label="球员" width="106" align="center" fixed="left">
        <template #default="{ row }">
          <span v-if="showNumber" class="jersey-number">{{ row.number }}</span>
          <el-button v-if="impactByName" link type="primary" @click="selectedName = row.name; showImpact = true">{{ row.name }}</el-button>
          <span v-else>{{ row.name }}</span>
        </template>
      </el-table-column>
      <el-table-column prop="score" label="得分" width="65" align="center" sortable>
        <template #default="{ row }">
          <span class="highlight-points">{{ row.score }}</span>
        </template>
      </el-table-column>
      <el-table-column prop="plusMinus" label="正负值" width="78" align="center" sortable>
        <template #default="{ row }">
          <el-tag :type="getPlusMinusType(row.plusMinus)">
            {{ row.plusMinus > 0 ? '+' : '' }}{{ row.plusMinus }}
          </el-tag>
        </template>
      </el-table-column>
      <el-table-column v-if="showExactTime" prop="playTime" label="上场时间" width="90" align="center" sortable>
        <template #default="{ row }">{{ formatTime(row.playTime) }}</template>
      </el-table-column>
      <el-table-column v-else prop="playMinutes" label="时长(分)" width="90" align="center" sortable />
      <el-table-column prop="fouls" label="犯规" width="70" align="center" sortable />
      <el-table-column v-if="impactByName" label="在场球队得分/min" width="150" align="center">
        <template #default="{ row }">{{ impactValue(row.name, 'onForRate') }}</template>
      </el-table-column>
      <el-table-column v-if="impactByName" label="在场球队丢分/min" width="150" align="center">
        <template #default="{ row }">{{ impactValue(row.name, 'onAgainstRate') }}</template>
      </el-table-column>
      <el-table-column v-if="showPerformance" label="当场表现" width="110" align="center">
        <template #default="{ row }">
          <el-tooltip
            v-if="row.performance"
            effect="dark"
            placement="top"
            :content="row.performance.desc"
          >
            <el-tag :type="row.performance.type" :effect="row.performance.effect">
              {{ row.performance.text }}
            </el-tag>
          </el-tooltip>
        </template>
      </el-table-column>
    </el-table>
    <el-dialog v-model="showImpact" :title="`${selectedName} · 单场在场影响`" width="min(96%, 780px)" top="6vh" append-to-body>
      <PlayerOnOffSummary :stats="impactByName?.get(selectedName)" />
    </el-dialog>
  </div>
</template>

<script setup>
import { formatTime } from '../utils/formatters';
import { ref } from 'vue';
import PlayerOnOffSummary from './PlayerOnOffSummary.vue';
const props = defineProps({
  title: { type: String, required: true },
  titleClass: { type: String, default: '' },
  players: { type: Array, default: () => [] },
  showNumber: { type: Boolean, default: false },
  showPerformance: { type: Boolean, default: true },
  showExactTime: { type: Boolean, default: false },
  impactByName: { type: Map, default: null },
});
const selectedName = ref('');
const showImpact = ref(false);
const impactValue = (name, key) => {
  const p = props.impactByName?.get(name);
  return p?.available && Number.isFinite(p[key]) ? p[key].toFixed(2) : '—';
};

// 获取正负值标签类型
const getPlusMinusType = (value) => {
  const num = parseFloat(value);
  if (num > 0) return 'success';
  if (num < 0) return 'danger';
  return 'info';
};
</script>

<style scoped>
.jersey-number { display:inline-block; width:24px; margin-right:4px; font-size:12px; font-weight:600; color:#637083; background:#f3f5f8; border-radius:6px; }
.team-title {
  margin: 18px 0 10px;
  font-size: 16px;
  padding-left: 10px;
  border-left: 4px solid;
}

.red-title {
  color: #F56C6C;
  border-color: #F56C6C;
}

.black-title {
  color: #303133;
  border-color: #303133;
}

.highlight-points {
  font-weight: bold;
  color: #E6A23C;
  font-size: 15px;
}
</style>
