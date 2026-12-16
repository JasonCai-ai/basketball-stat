<template>
  <div class="annual-stats-page">
    <header class="bar">
      <button class="brand" @click="goBack" aria-label="返回篮球记分台"><svg width="29" height="29" viewBox="0 0 32 32" aria-hidden="true"><circle cx="16" cy="16" r="15" fill="#ff7e35"/><g stroke="#422516" stroke-width="1.65" fill="none"><circle cx="16" cy="16" r="14.5"/><path d="M3 10Q17 16 29 22M10 29Q16 15 22 3M2 19Q15 23 18 30M14 2Q18 12 30 13"/></g></svg>篮球记分台</button>
      <nav>
        <button @click="router.push('/match-history')"><el-icon><Clock /></el-icon>历史比分</button>
        <button :disabled="store.loading" @click="refreshData"><el-icon><Refresh /></el-icon>刷新</button>
        <button aria-label="缓存说明" title="缓存说明" @click="clearCache"><el-icon><InfoFilled /></el-icon></button>
      </nav>
    </header>
    <main class="deck">
      <section class="board" aria-label="年度概览">
        <div class="paint left"></div><div class="paint right"></div>
        <div class="metric"><strong>{{ store.loading ? '—' : store.totalGames }}</strong>比赛场次</div>
        <div class="season">
          <h1>年度统计</h1>
          <label>
            <select aria-label="选择年份" v-model="selectedYear" :disabled="store.loading" @change="handleYearChange(selectedYear)">
              <option v-for="year in availableYears" :key="year" :value="year">{{ year }} 年</option>
            </select>
            <el-icon><ArrowDown /></el-icon>
          </label>
        </div>
        <div class="metric"><strong>{{ store.loading ? '—' : store.playerAnnualStats.length }}</strong>参与球员</div>
      </section>
      <div v-if="store.loading" class="loading-container">
        <el-icon class="is-loading"><Loading /></el-icon> 正在加载 {{ selectedYear }} 年数据…
      </div>
      <section v-else-if="store.playerAnnualStats.length" class="panel">
        <div class="toolbar">
          <div class="tabs" role="group" aria-label="统计视图">
            <button v-for="(label, key) in views" :key="key" :aria-pressed="statsView === key" @click="statsView = key">{{ label }}</button>
          </div>
          <el-input v-if="statsView !== 'prediction'" v-model="searchText" aria-label="搜索球员姓名或号码"
            placeholder="搜索姓名或号码" clearable :prefix-icon="Search" />
        </div>
        <WinPredictionPanel v-show="statsView === 'prediction'" />
        <CareerImpactRankings
          v-if="statsView === 'career'" :rows="filteredCareerStats" :all-rows="store.careerOnOffRankings"
          :status="store.careerStatus" :loading="store.careerLoading" :complete="store.careerComplete"
          @open="showPlayerHistory" @retry="store.loadCareerData(true)"
        />
        <p v-else-if="store.careerStatus.error" class="career-warning">生涯数据未齐：{{ store.careerStatus.error }} <el-button link type="primary" @click="store.loadCareerData(true)">重试</el-button></p>
        <el-table
          v-if="statsView === 'annual'"
          :data="filteredStats"
          class="annual-table"
          :default-sort="{ prop: 'avgPoints', order: 'descending' }"
          style="width: 100%"
        >
          <el-table-column prop="name" label="球员 / 卡片" width="120" fixed>
            <template #default="{ row }">
              <div class="player-actions">
              <button class="player" @click="showPlayerHistory(row.name)">
                <span>{{ row.preferredNumber || '—' }}</span>
                {{ row.name }}
              </button>
              <button class="open-card" :aria-label="row.name + '的年度个人卡片'" title="年度个人卡片" @click="cardPlayer = row">
                <el-icon><Postcard /></el-icon>
              </button>
              </div>
            </template>
          </el-table-column>
          <el-table-column prop="powerRating" label="战力值" width="76" align="center" sortable>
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
          <el-table-column prop="avgPoints" label="场均得分" width="88" align="center" sortable>
            <template #default="{ row }">
              <b class="average">{{ row.avgPoints.toFixed(1) }}</b>
            </template>
          </el-table-column>

          <el-table-column prop="gamesPlayed" label="参赛场次" width="88" align="center" sortable>
            <template #default="{ row }">
              {{ row.gamesPlayed }}
            </template>
          </el-table-column>

          <el-table-column prop="totalPoints" label="总得分" width="100" align="center" sortable>
            <template #default="{ row }">
              <span class="highlight-points">{{ row.totalPoints }}</span>
            </template>
          </el-table-column>

          <el-table-column prop="avgPlusMinus" label="场均正负值" width="120" align="center" sortable>
            <template #default="{ row }">
              <el-tag :type="getPlusMinusType(row.avgPlusMinus)">
                {{ row.avgPlusMinus > 0 ? '+' : '' }}{{ row.avgPlusMinus }}
              </el-tag>
            </template>
          </el-table-column>

          <el-table-column prop="careerImpact" label="生涯净影响/min" width="170" align="center" sortable :sort-method="store.compareCareerImpact">
            <template #header><el-tooltip :content="CAREER_IMPACT_DESCRIPTION" placement="top"><span tabindex="0">生涯净影响/min ⓘ</span></el-tooltip></template>
            <template #default="{ row }"><CareerImpactCell :stats="store.careerOnOffByName.get(row.name)" :loading="store.careerLoading" :complete="store.careerComplete" @open="showPlayerHistory(row.name)" /></template>
          </el-table-column>

          <el-table-column prop="avgPlayTime" label="场均时长(分)" width="130" align="center" sortable>
            <template #default="{ row }">
              {{ row.avgPlayTime.toFixed(1) }}
            </template>
          </el-table-column>

          <el-table-column prop="totalFouls" label="总犯规" width="100" align="center" sortable>
            <template #default="{ row }">
              <el-tag type="warning">{{ row.totalFouls }}</el-tag>
            </template>
          </el-table-column>

          <el-table-column prop="avgFouls" label="场均犯规" width="110" align="center" sortable>
            <template #default="{ row }">
              {{ row.avgFouls.toFixed(1) }}
            </template>
          </el-table-column>

          <el-table-column prop="wins" label="胜场" width="80" align="center" sortable>
            <template #default="{ row }">
              <el-tag type="success">{{ row.wins }}</el-tag>
            </template>
          </el-table-column>

          <el-table-column prop="losses" label="负场" width="80" align="center" sortable>
            <template #default="{ row }">
              <el-tag type="danger">{{ row.losses }}</el-tag>
            </template>
          </el-table-column>

          <el-table-column prop="winRate" label="胜率／胜场差" width="150" align="center" sortable>
            <template #header>
              <el-tooltip effect="dark" placement="top" :content="gamesBehindDescription(store.standingsLeader)">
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

    <!-- 球员历史数据对话框 -->
    <el-dialog
      v-model="showHistoryDialog"
      :title="`${selectedPlayerName} - ${selectedYear}年度比赛记录`"
      width="min(94%, 960px)" top="6vh"
      :close-on-click-modal="false"
    >
      <PlayerOnOffSummary
        :stats="store.getCareerOnOff(selectedPlayerName)"
        title="职业生涯 · 在场影响"
        :scope="`已收录普通比赛（${store.careerStatus.years.join('、')} 年），已加载 ${store.careerStatus.loaded} / ${store.careerStatus.total} 场`"
        :loading="store.careerLoading"
        :load-error="store.careerStatus.error"
        @retry="store.loadCareerData(true)"
      />
      <el-table
        :data="playerHistoryData"
        stripe
        border
        style="width: 100%"
      >
        <el-table-column prop="date" label="日期" width="120" align="center" />
        <el-table-column prop="number" label="号码" width="80" align="center" />
        <el-table-column prop="team" label="队伍" width="80" align="center">
          <template #default="{ row }">
            <el-tag :type="row.team === '红队' ? 'danger' : 'info'">
              {{ row.team }}
            </el-tag>
          </template>
        </el-table-column>
        <el-table-column prop="points" label="得分" width="80" align="center" sortable />
        <el-table-column prop="plusMinus" label="正负值" width="100" align="center" sortable>
          <template #default="{ row }">
            <el-tag :type="getPlusMinusType(row.plusMinus)">
              {{ row.plusMinus > 0 ? '+' : '' }}{{ row.plusMinus }}
            </el-tag>
          </template>
        </el-table-column>
        <el-table-column prop="playTime" label="时长(分)" width="100" align="center" sortable />
        <el-table-column prop="fouls" label="犯规" width="80" align="center" sortable />
        <el-table-column prop="result" label="结果" width="80" align="center">
          <template #default="{ row }">
            <el-tag v-if="row.result === '胜'" type="success">胜</el-tag>
            <el-tag v-else-if="row.result === '负'" type="danger">负</el-tag>
            <span v-else>-</span>
          </template>
        </el-table-column>
      </el-table>
      
      <template #footer>
        <el-button @click="showHistoryDialog = false">关闭</el-button>
      </template>
    </el-dialog>
  </div>
</template>

<script setup>
import '../assets/courtside.css';
import { ratingPowerType as getPowerType, RATING_CONFIG } from '../utils/ratingModel.js';
import { gamesBehindDescription } from '../utils/annualStandings.js';
import { ref, computed, onMounted, onBeforeUnmount } from 'vue';
import AnnualPlayerCard from '../components/AnnualPlayerCard.vue';
import WinPredictionPanel from '../components/WinPredictionPanel.vue';
import PlayerOnOffSummary from '../components/PlayerOnOffSummary.vue';
import CareerImpactCell from '../components/CareerImpactCell.vue';
import CareerImpactRankings from '../components/CareerImpactRankings.vue';
import { CAREER_IMPACT_DESCRIPTION } from '../utils/playerOnOff.js';
import { useRouter } from 'vue-router';
import { useAnnualStatsStore } from '../stores/annualStatsStore';
import { ElMessage, ElMessageBox } from 'element-plus';
import { Postcard, Refresh, Clock, ArrowDown, InfoFilled, Loading, Search } from '@element-plus/icons-vue';

const router = useRouter();
const views = { annual: '年度统计', career: '生涯影响', prediction: '胜负预测' };

const store = useAnnualStatsStore();
const selectedYear = ref(new Date().getFullYear());
const searchText = ref('');
const statsView = ref('annual');
const filteredCareerStats = computed(() => {
  const search = searchText.value.toLowerCase();
  return store.careerOnOffRankings.filter(p => !search || p.name.toLowerCase().includes(search) || String(p.number).toLowerCase().includes(search));
});
const cardPlayer = ref(null);
const showHistoryDialog = ref(false);
const selectedPlayerName = ref('');
const playerHistoryData = ref([]);

// 可选年份（从2024到当前年份）
const availableYears = computed(() => {
  const currentYear = new Date().getFullYear();
  const years = [];
  for (let year = 2024; year <= currentYear; year++) {
    years.push(year);
  }
  return years.reverse();
});

// 返回主页
const goBack = () => {
  router.push('/dashboard');
};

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

// 显示球员历史数据
const showPlayerHistory = (playerName) => {
  selectedPlayerName.value = playerName;
  playerHistoryData.value = store.getPlayerHistory(playerName);
  showHistoryDialog.value = true;
  store.loadCareerData();
};

// 过滤后的统计数据
const filteredStats = computed(() => {
  if (!searchText.value) {
    return store.playerAnnualStats;
  }
  const search = searchText.value.toLowerCase();
  return store.playerAnnualStats.filter(player => 
    player.name.toLowerCase().includes(search) || 
    String(player.number).toLowerCase().includes(search)
  );
});

// 获取正负值标签类型
const getPlusMinusType = (value) => {
  const num = parseFloat(value);
  if (num > 0) return 'success';
  if (num < 0) return 'danger';
  return 'info';
};


onBeforeUnmount(() => document.body.classList.remove('courtside-page'));
onMounted(async () => {
  document.body.classList.add('courtside-page');
  await handleYearChange(selectedYear.value);
  store.loadCareerData();
});
</script>

<style scoped>
.annual-stats-page {
  min-height: 100vh;
  --el-color-primary: var(--rust);
  --el-color-primary-light-3: #d76826;
  --el-color-primary-light-9: var(--warm);
  --el-color-success: #168262;
  --el-color-danger: var(--r);
  --el-text-color-primary: var(--text);
  --el-border-radius-base: 8px;
}
.bar button, .tabs button, .player {
  margin: 0; background: transparent; color: inherit; padding: 0;
  display: inline-flex; align-items: center; white-space: nowrap;
}
nav, .toolbar, .tabs { display: flex; align-items: center; color: var(--quiet); }
nav { margin-left: auto; gap: 16px; }
nav button { gap: 5px; font-size: 13px; min-height: 32px; }
nav button:hover, .player:hover, .tabs button:hover { color: var(--rust); }
.board { text-align: center; margin-bottom: 14px; grid-template-columns: 1fr auto 1fr; }
.metric { font-size: 13px; color: #d4dce9; }
.metric strong { display: block; color: white; font: 800 clamp(42px,5vw,68px)/1 Arial; letter-spacing: -.04em; margin-bottom: 6px; }
h1 { font-size: clamp(19px,2vw,26px); margin: 0 0 8px; }
.season label { position: relative; display: inline-flex; align-items: center; }
.season select {
  appearance: none; cursor: pointer; border: none; border-radius: 8px;
  background: var(--hot); color: #24190f; margin: 0; padding: 8px 32px 8px 15px; font-weight: 650;
}
.season .el-icon { position: absolute; right: 10px; pointer-events: none; color: #24190f; }
.loading-container, .career-warning { padding: 24px; text-align: center; color: var(--quiet); }
.toolbar { padding: 0 16px; border-bottom: 1px solid var(--line); justify-content: space-between; }
.tabs { gap: 24px; }
.tabs button { height: 52px; border-radius: 0; }
.tabs button[aria-pressed=true] { box-shadow: inset 0 -3px var(--hot); color: var(--text); font-weight: 650; }
.toolbar .el-input { width: 220px; }
:deep(input), :deep(.el-button) { margin: 0; }
:deep(.el-input__wrapper) { background: var(--soft); box-shadow: inset 0 0 0 1px var(--line); }
:deep(.el-table) {
  --el-table-border-color: var(--line);
  --el-table-header-bg-color: var(--soft);
  --el-table-header-text-color: var(--quiet);
  --el-table-text-color: var(--text);
  --el-table-row-hover-bg-color: #fff8f2;
}
:deep(.el-table table) { margin: 0; box-shadow: none; border-collapse: separate; border-spacing: 0; }
:deep(.el-table .el-table__cell) { border-top: none; border-left: none; border-right: none; }
:deep(.el-table th .cell) { font-size: 12px; white-space: nowrap; }
:deep(.el-table .cell) { padding: 0 7px; }
:deep(.el-table td.el-table__cell) { padding: 6px 0; }
:deep(.el-tag) { background: transparent; border: none; font-size: 14px; font-weight: 550; padding: 0; }
:deep(.el-tag--dark) { background: var(--warm); color: var(--rust); border-radius: 7px; min-width: 36px; }
.player-actions { display: flex; align-items: center; justify-content: space-between; }
.open-card { display: grid; place-items: center; width: 30px; height: 36px; padding: 0; margin: 0; color: var(--rust); font-size: 18px; background: transparent; }
.open-card:hover { background: var(--warm); }
.player { gap: 4px; font-weight: 650; min-height: 36px; }
.player span { background: var(--soft); color: var(--quiet); font: 600 12px/28px Arial; width: 28px; border-radius: 50%; }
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
  .annual-stats-page .deck { padding: 8px; }
  .annual-stats-page .bar { padding: 9px 10px; gap: 6px; }
  .annual-stats-page .brand { font-size: 16px; gap: 5px; }
  nav { gap: 10px; }
  nav button { font-size: 12px; gap: 2px; }
  .board { margin-bottom: 8px; padding: 15px 0; }
  .toolbar { flex-wrap: wrap; padding: 0 10px; }
  .tabs { width: 100%; justify-content: space-around; gap: 8px; }
  .tabs button { height: 44px; }
  .annual-table :deep(th .cell) { padding: 0 3px; }
  .toolbar .el-input { width: 100%; margin: 9px 0; }
  .win-prediction-panel { --el-card-padding: 10px; }
  .win-prediction-panel :deep(.el-button) { margin: 0; }
}
</style>
