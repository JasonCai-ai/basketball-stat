<template>
  <div class="court-shell annual-stats-page">
    <header class="bar">
      <CourtBrand />
      <nav>
        <button @click="router.push('/match-history')"><el-icon><Clock /></el-icon>历史比分</button>
        <button :disabled="store.loading" @click="refreshData"><el-icon><Refresh /></el-icon>刷新</button>
        <button aria-label="缓存说明" title="缓存说明" @click="clearCache"><el-icon><InfoFilled /></el-icon></button>
      </nav>
    </header>
    <main class="deck">
      <SeasonBoard v-model="selectedYear" title="年度统计" :years="availableYears" :loading="store.loading"
        :games="store.totalGames" :players="store.playerAnnualStats.length" @update:model-value="handleYearChange" />
      <div v-if="store.loading" class="loading-container">
        <el-icon class="is-loading"><Loading /></el-icon> 正在加载 {{ selectedYear }} 年数据…
      </div>
      <section v-else-if="store.playerAnnualStats.length" class="panel">
        <div class="toolbar">
          <div class="tabs" role="group" aria-label="统计视图">
            <button v-for="(label, key) in views" :key="key" :aria-pressed="statsView === key" @click="statsView = key">{{ label }}</button>
          </div>
          <el-input v-if="statsView === 'annual' || statsView === 'career'" v-model="searchText" aria-label="搜索球员姓名或号码"
            placeholder="搜索姓名或号码" clearable :prefix-icon="Search" />
        </div>
        <WinPredictionPanel v-show="statsView === 'prediction'" />
        <BestLineup v-if="statsView === 'best'" :year="selectedYear" />
        <CareerImpactRankings
          v-if="statsView === 'career'" :rows="filteredCareerStats" :all-rows="store.careerOnOffRankings"
          :status="store.careerStatus" :loading="store.careerLoading" :complete="store.careerComplete"
          @open="name => historyDialog.open(name, true)" @retry="store.loadCareerData(true)"
        />
        <p v-else-if="statsView === 'annual' && store.careerStatus.error" class="career-warning">生涯数据未齐：{{ store.careerStatus.error }} <el-button link type="primary" @click="store.loadCareerData(true)">重试</el-button></p>
        <div v-if="statsView === 'annual'" class="annual-rank-note">
        出勤 ≥ 10%（至少 {{ annualMinimum(store.totalGames) }} 场）参与排名，未达标球员列在末尾
      </div>
        <el-table
          v-if="statsView === 'annual'"
          :data="filteredStats"
          class="annual-table"
          :default-sort="annualSort"
      @sort-change="({ prop, order }) => annualSort = { prop, order }"
          style="width: 100%"
        >
          <el-table-column label="排名" width="62" align="center" fixed>
          <template #default="{ row }">
            <span v-if="!row.qualified" class="unranked">未达标</span>
            <b v-else>{{ row.annualRank ?? '—' }}</b>
          </template>
        </el-table-column>
          <el-table-column prop="name" label="球员 / 卡片" width="120" fixed>
            <template #default="{ row }">
              <div class="player-actions">
              <button class="player" @click="historyDialog.open(row.name)">
                <span>{{ row.preferredNumber || '—' }}</span>
                {{ row.name }}
              </button>
              <button class="open-card" :aria-label="row.name + '的年度个人卡片'" title="年度个人卡片" @click="cardPlayer = row">
                <el-icon><Postcard /></el-icon>
              </button>
              </div>
            </template>
          </el-table-column>
          <el-table-column prop="powerRating" label="战力值" width="76" align="center" sortable="custom" :sort-orders="['descending', 'ascending']">
            <template #header>
              <el-tooltip
                effect="dark"
                placement="top"
                :content="`0-100。${RATING_CONFIG.powerCenter} 为参考强度刻度；技术统计基础为近期60%、全季40%。近期最多${RATING_CONFIG.formGames}次出场，样本不足时更多参考个人全季表现。`"
              >
                <span>战力值</span>
              </el-tooltip>
            </template>
            <template #default="{ row }">
              <el-tag :type="getPowerType(row.powerRating)" effect="dark">
                {{ row.powerRating }}
              </el-tag>
            </template>
          </el-table-column>
          <el-table-column prop="avgPoints" label="场均得分" width="88" align="center" sortable="custom" :sort-orders="['descending', 'ascending']">
            <template #default="{ row }">
              <b class="average">{{ row.avgPoints.toFixed(1) }}</b>
            </template>
          </el-table-column>

          <el-table-column prop="gamesPlayed" label="参赛场次" width="88" align="center" sortable="custom" :sort-orders="['descending', 'ascending']">
            <template #default="{ row }">
              {{ row.gamesPlayed }}
            </template>
          </el-table-column>

          <el-table-column prop="totalPoints" label="总得分" width="100" align="center" sortable="custom" :sort-orders="['descending', 'ascending']">
            <template #default="{ row }">
              <span class="highlight-points">{{ row.totalPoints }}</span>
            </template>
          </el-table-column>

          <el-table-column prop="avgPlusMinus" label="场均正负值" width="120" align="center" sortable="custom" :sort-orders="['descending', 'ascending']">
            <template #default="{ row }">
              <el-tag :type="getPlusMinusType(row.avgPlusMinus)">
                {{ row.avgPlusMinus > 0 ? '+' : '' }}{{ row.avgPlusMinus }}
              </el-tag>
            </template>
          </el-table-column>

          <el-table-column prop="careerImpact" label="生涯净影响/min" width="170" align="center" sortable="custom" :sort-orders="['descending', 'ascending']">
            <template #header><el-tooltip :content="CAREER_IMPACT_DESCRIPTION + ' 年度表仅在当年出勤达标者中比较生涯净影响。'" placement="top"><span tabindex="0">生涯净影响/min ⓘ</span></el-tooltip></template>
            <template #default="{ row }"><CareerImpactCell :annual-rank="row.annualImpactRank" :stats="store.careerOnOffByName.get(row.name)" :loading="store.careerLoading" :complete="store.careerComplete" @open="historyDialog.open(row.name, true)" /></template>
          </el-table-column>

          <el-table-column prop="avgPlayTime" label="场均时长(分)" width="130" align="center" sortable="custom" :sort-orders="['descending', 'ascending']">
            <template #default="{ row }">
              {{ row.avgPlayTime.toFixed(1) }}
            </template>
          </el-table-column>

          <el-table-column prop="totalFouls" label="总犯规" width="100" align="center" sortable="custom" :sort-orders="['ascending', 'descending']">
            <template #default="{ row }">
              <el-tag type="warning">{{ row.totalFouls }}</el-tag>
            </template>
          </el-table-column>

          <el-table-column prop="avgFouls" label="场均犯规" width="110" align="center" sortable="custom" :sort-orders="['ascending', 'descending']">
            <template #default="{ row }">
              {{ row.avgFouls.toFixed(1) }}
            </template>
          </el-table-column>

          <el-table-column prop="wins" label="胜场" width="80" align="center" sortable="custom" :sort-orders="['descending', 'ascending']">
            <template #default="{ row }">
              <el-tag type="success">{{ row.wins }}</el-tag>
            </template>
          </el-table-column>

          <el-table-column prop="losses" label="负场" width="80" align="center" sortable="custom" :sort-orders="['ascending', 'descending']">
            <template #default="{ row }">
              <el-tag type="danger">{{ row.losses }}</el-tag>
            </template>
          </el-table-column>

          <el-table-column prop="winRate" label="胜率／胜场差" width="150" align="center" sortable="custom" :sort-orders="['descending', 'ascending']">
            <template #header>
              <el-tooltip effect="dark" placement="top" :content="gamesBehindDescription(store.standingsLeader, store.totalGames)">
                <span tabindex="0">胜率／胜场差 ⓘ</span>
              </el-tooltip>
            </template>
            <template #default="{ row }">
              <span :class="{ 'high-win-rate': row.winRate >= 60 }">{{ row.winRate.toFixed(1) }}%</span>
              <span> / {{ row.gamesBehind === null ? '—' : row.gamesBehind.toFixed(1) }}</span>
            </template>
          </el-table-column>

        </el-table>
      </section>
      <el-empty v-else description="暂无数据">
        <el-button type="primary" @click="refreshData">加载数据</el-button>
      </el-empty>
    </main>

    <AnnualPlayerCard v-if="cardPlayer" :player="cardPlayer" :year="selectedYear" @close="cardPlayer = null" />

    <PlayerHistoryDialog ref="historyDialog" />
  </div>
</template>

<script setup>
import BestLineup from '../components/BestLineup.vue';
import CourtBrand from '../components/CourtBrand.vue';
import SeasonBoard from '../components/SeasonBoard.vue';
import { ratingPowerType as getPowerType, RATING_CONFIG } from '../utils/ratingModel.js';
import { annualMinimum, annualTableRows, gamesBehindDescription } from '../utils/annualStandings.js';
import { ref, computed, onMounted } from 'vue';
import AnnualPlayerCard from '../components/AnnualPlayerCard.vue';
import WinPredictionPanel from '../components/WinPredictionPanel.vue';
import PlayerHistoryDialog from '../components/PlayerHistoryDialog.vue';
import CareerImpactCell from '../components/CareerImpactCell.vue';
import CareerImpactRankings from '../components/CareerImpactRankings.vue';
import { CAREER_IMPACT_DESCRIPTION } from '../utils/playerOnOff.js';
import { useRouter } from 'vue-router';
import { useAnnualStatsStore } from '../stores/annualStatsStore';
import { ElMessage, ElMessageBox } from 'element-plus';
import { Postcard, Refresh, Clock, InfoFilled, Loading, Search } from '@element-plus/icons-vue';

const router = useRouter();
const views = { annual: '年度统计', best: '最佳阵容', career: '生涯影响', prediction: '胜负预测' };

const store = useAnnualStatsStore();
const selectedYear = ref(new Date().getFullYear());
const searchText = ref('');
const statsView = ref('annual');
const filteredCareerStats = computed(() => {
  const search = searchText.value.toLowerCase();
  return store.careerOnOffRankings.filter(p => !search || p.name.toLowerCase().includes(search) || String(p.number).toLowerCase().includes(search));
});
const cardPlayer = ref(null);
const historyDialog = ref(null);

// 可选年份（从2024到当前年份）
const availableYears = computed(() => {
  const currentYear = new Date().getFullYear();
  const years = [];
  for (let year = 2024; year <= currentYear; year++) {
    years.push(year);
  }
  return years.reverse();
});

// 切换年份
const handleYearChange = async (year) => {
  try {
    await store.loadYearData(year);
    ElMessage.success(`已加载 ${year} 年数据`);
  } catch (error) {
    ElMessage.error(`加载 ${year} 年数据失败: ${error.message}`);
  }
};

// 刷新数据
const refreshData = async () => {
  try {
    await store.loadYearData(selectedYear.value);
    ElMessage.success('数据刷新成功');
  } catch (error) {
    ElMessage.error(`数据刷新失败: ${error.message}`);
  }
};

// 清除缓存
const clearCache = async () => {
  try {
    await ElMessageBox.confirm(
      '年度统计数据每次都会从网络实时加载最新数据，无需清除缓存。',
      '提示',
      {
        confirmButtonText: '知道了',
        showCancelButton: false,
        type: 'info',
      }
    );
  } catch (error) {
    // 用户关闭对话框
  }
};


const annualSort = ref({ prop: 'avgPoints', order: 'descending' });
const filteredStats = computed(() => annualTableRows(
  store.playerAnnualStats, store.totalGames, annualSort.value, searchText.value
));

const getPlusMinusType = (value) => {
  const num = parseFloat(value);
  if (num > 0) return 'success';
  if (num < 0) return 'danger';
  return 'info';
};


onMounted(async () => {
  await handleYearChange(selectedYear.value);
  store.loadCareerData();
});
</script>

<style scoped>
.bar button, .tabs button, .player {
  margin: 0; background: transparent; color: inherit; padding: 0;
  display: inline-flex; align-items: center; white-space: nowrap;
}
nav, .toolbar, .tabs { display: flex; align-items: center; color: var(--quiet); }
nav { margin-left: auto; gap: 16px; }
nav button { gap: 5px; font-size: 13px; min-height: 32px; }
nav button:hover, .player:hover, .tabs button:hover { color: var(--rust); }
.loading-container, .career-warning { padding: 24px; text-align: center; color: var(--quiet); }
.toolbar { padding: 0 16px; border-bottom: 1px solid var(--line); justify-content: space-between; }
.tabs { gap: 24px; }
.tabs button { height: 52px; border-radius: 0; }
.tabs button[aria-pressed=true] { box-shadow: inset 0 -3px var(--hot); color: var(--text); font-weight: 650; }
.toolbar .el-input { width: 220px; }
:deep(input), :deep(.el-button) { margin: 0; }
:deep(.el-input__wrapper) { background: var(--soft); box-shadow: inset 0 0 0 1px var(--line); }
:deep(.el-tag) { background: transparent; border: none; font-size: 14px; font-weight: 550; padding: 0; }
:deep(.el-tag--dark) { background: var(--warm); color: var(--rust); border-radius: 7px; min-width: 36px; }
.average { font-size: 16px; }
.high-win-rate { color: var(--el-color-success); }
:deep(.el-dialog) { border-radius: 14px; }
.career-rankings, .win-prediction-panel { border: none; box-shadow: none; margin: 0; }
.win-prediction-panel :deep(.pool-section) { background: var(--soft); border: 1px solid var(--line); }
.win-prediction-panel :deep(.cfg-hint) { color: var(--quiet); font-size: 12px; font-weight: 400; }
.win-prediction-panel :deep(.pool-label) { color: var(--text); }
.win-prediction-panel :deep(.pool-actions) { flex-wrap: wrap; }
.win-prediction-panel :deep(.chip-pool), .win-prediction-panel :deep(.chip-pool:hover) {
  background: var(--warm); border-color: var(--hot); box-shadow: none; color: var(--rust);
}
.win-prediction-panel :deep(.chip-pool small) { color: inherit; }
.win-prediction-panel :deep(.el-button--success) { background: var(--hot); color: var(--text); border: none; }
.win-prediction-panel :deep(.is-disabled) { opacity: .55; }
@media(max-width: 620px) {
  nav { gap: 10px; }
  nav button { font-size: 12px; gap: 2px; }

  .toolbar { flex-wrap: wrap; padding: 0 10px; }
  .tabs { width: 100%; justify-content: space-around; gap: 8px; }
  .tabs button { height: 44px; }
  .annual-table :deep(th .cell) { padding: 0 3px; }
  .toolbar .el-input { width: 100%; margin: 9px 0; }
  .win-prediction-panel { --el-card-padding: 10px; }
  .win-prediction-panel :deep(.el-button) { margin: 0; }
}
</style>
