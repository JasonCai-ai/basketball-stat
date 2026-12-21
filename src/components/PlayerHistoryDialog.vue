<template>
  <el-dialog
    v-model="visible" destroy-on-close
    :title="`${player} · ${store.currentYear}年度比赛记录`"
    width="min(94%, 960px)" top="6vh"
    :close-on-click-modal="false"
  >
    <div class="record-switch" role="group" aria-label="个人数据">
      <button :aria-pressed="!career" @click="career = false">逐场记录</button>
      <button :aria-pressed="career" @click="career = true">生涯影响</button>
    </div>
    <PlayerOnOffSummary v-if="career"
      :stats="store.getCareerOnOff(player)"
      title="职业生涯 · 在场影响"
      :scope="`已收录普通比赛（${store.careerStatus.years.join('、')} 年），已加载 ${store.careerStatus.loaded} / ${store.careerStatus.total} 场`"
      :loading="store.careerLoading"
      :load-error="store.careerStatus.error"
      @retry="store.loadCareerData(true)"
    />
    <el-table v-else
      :data="playerHistoryData" :default-sort="{ prop: 'date', order: 'descending' }"
      max-height="55vh"
      style="width: 100%"
    >
      <el-table-column prop="date" label="日期" width="116" align="center" fixed sortable />
      <el-table-column prop="result" label="结果" width="54" align="center">
        <template #default="{ row }">
          <el-tag v-if="row.result === '胜'" type="success">胜</el-tag>
          <el-tag v-else-if="row.result === '负'" type="danger">负</el-tag>
          <span v-else>-</span>
        </template>
      </el-table-column>
      <el-table-column prop="points" label="得分" width="65" align="center" sortable />
      <el-table-column prop="plusMinus" label="正负值" width="78" align="center" sortable>
        <template #default="{ row }">
          <el-tag :type="getPlusMinusType(row.plusMinus)">
            {{ row.plusMinus > 0 ? '+' : '' }}{{ row.plusMinus }}
          </el-tag>
        </template>
      </el-table-column>
      <el-table-column prop="playTime" label="时长(分)" width="100" align="center" sortable />
      <el-table-column prop="fouls" label="犯规" width="80" align="center" sortable />
      <el-table-column prop="number" label="号码" width="80" align="center" />
      <el-table-column prop="team" label="队伍" width="80" align="center">
        <template #default="{ row }">
          <el-tag :type="row.team === '红队' ? 'danger' : 'info'">
            {{ row.team }}
          </el-tag>
        </template>
      </el-table-column>
    </el-table>

    <template #footer>
      <el-button @click="visible = false">关闭</el-button>
    </template>
  </el-dialog>
</template>
<script setup>
import { computed, ref } from 'vue';
import { useAnnualStatsStore } from '../stores/annualStatsStore';
import PlayerOnOffSummary from './PlayerOnOffSummary.vue';
const visible = ref(false);
const player = ref('');
const career = ref(false);
function open(name, showCareer = false) {
  player.value = name;
  career.value = showCareer;
  visible.value = true;
  store.loadCareerData();
}
defineExpose({ open });
const store = useAnnualStatsStore();
const playerHistoryData = computed(() => store.getPlayerHistory(player.value));
const getPlusMinusType = n => n > 0 ? 'success' : n < 0 ? 'danger' : 'info';
</script>
<style scoped>
.record-switch { display:flex; gap:20px; border-bottom:1px solid #e4e8ee; margin:0 0 12px; }
.record-switch button { background:none; color:#637083; margin:0; padding:8px 2px 11px; border-radius:0; }
.record-switch button[aria-pressed=true] { color:#18202d; font-weight:650; box-shadow:inset 0 -3px #ff8b43; }
</style>
