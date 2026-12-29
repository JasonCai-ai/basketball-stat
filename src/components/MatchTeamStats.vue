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
          <el-button v-if="impactByName" link type="primary" title="个人战报和在场影响" @click="openPlayer(row)">{{ row.name }}</el-button>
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
    <el-dialog v-model="showPlayer" :title="selectedName + ' · 单场数据'" width="min(96%, 780px)"
      top="3vh" append-to-body destroy-on-close>
      <el-tabs v-model="tab" class="player-tabs">
        <el-tab-pane v-if="report" label="个人战报" name="poster">
          <PlayerPoster :key="filename" :label="teams[report.t] + ' #' + report.p[0] + ' ' + selectedName"
            :portrait-id="portraitKey(false, report.p)" :filename="filename"
            :alt="selectedName + ' 个人战报，得分 ' + report.s.pts + '，上场 ' + formatTime(report.s.total) + '，正负值 ' + report.s.pm + '，犯规 ' + report.s.pf"
            :paint="drawPoster" />
        </el-tab-pane>
        <el-tab-pane label="在场影响" name="impact">
          <PlayerOnOffSummary :stats="impactByName?.get(selectedName)" />
        </el-tab-pane>
      </el-tabs>
    </el-dialog>
  </div>
</template>

<script setup>
import { formatTime } from '../utils/formatters';
import { computed, ref, shallowRef } from 'vue';
import PlayerPoster from './PlayerPoster.vue';
import { paintMatchPoster, portraitKey } from '../courtside/poster.js';
import { buildCourtsideModel, reportData } from '../utils/courtsideModel.js';
import PlayerOnOffSummary from './PlayerOnOffSummary.vue';
const props = defineProps({
  title: { type: String, required: true },
  titleClass: { type: String, default: '' },
  players: { type: Array, default: () => [] },
  showNumber: { type: Boolean, default: false },
  showPerformance: { type: Boolean, default: true },
  showExactTime: { type: Boolean, default: false },
  match: Object,
  impactByName: { type: Map, default: null },
});
const selectedName = ref('');
const showPlayer = ref(false);
const report = shallowRef(null);
const tab = ref('poster');
const teams = ['红队', '黑队'];
const filename = computed(() => (props.match.date + '-' + teams[report.value.t] + '-' + selectedName.value + '-个人战报.png').replace(/[\\/:*?"<>|]/g, '_'));

function openPlayer(row) {
  selectedName.value = row.name;
  report.value = null;
  if (props.match?.data?.details) {
    const model = buildCourtsideModel(props.match.data);
    const t = teams.indexOf(row.team);
    const i = model.roster[t]?.findIndex(([number, name]) => name === row.name && number === String(row.number));
    if (i >= 0) report.value = reportData(model, t, i, true);
  }
  tab.value = report.value ? 'poster' : 'impact';
  showPlayer.value = true;
}
function drawPoster(canvas, photo) {
  paintMatchPoster(canvas, report.value, photo, teams, props.match.date);
}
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
