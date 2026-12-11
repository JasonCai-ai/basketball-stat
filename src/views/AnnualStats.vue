<template>
  <div class="annual-stats-page">
    <el-container>
      <el-header height="60px" class="page-header">
        <h1>年度技术统计</h1>
        <div class="header-actions">
          <el-button 
            size="small"
            @click="goBack"
          >
            返回主页
          </el-button>
          <el-select 
            v-model="selectedYear" 
            placeholder="选择年份" 
            @change="handleYearChange"
            style="width: 150px; margin-right: 10px;"
          >
            <el-option
              v-for="year in availableYears"
              :key="year"
              :label="`${year}年`"
              :value="year"
            />
          </el-select>
          <el-button 
            type="primary" 
            :loading="store.loading"
            @click="refreshData"
            :icon="RefreshIcon"
          >
            刷新数据
          </el-button>
          <el-button 
            type="warning"
            @click="clearCache"
            :icon="DeleteIcon"
          >
            清除缓存
          </el-button>
        </div>
      </el-header>

      <el-main class="stats-main">
        <!-- 加载状态 -->
        <div v-if="store.loading" class="loading-container">
          <el-icon class="is-loading" :size="50">
            <Loading />
          </el-icon>
          <p>正在加载 {{ selectedYear }} 年数据...</p>
        </div>

        <!-- 数据展示 -->
        <div v-else-if="store.playerAnnualStats.length > 0">
          <!-- 统计概览 -->
          <el-card class="summary-card" shadow="hover">
            <template #header>
              <div class="card-header">
                <span>数据概览</span>
                <el-tag type="success">{{ selectedYear }}年</el-tag>
              </div>
            </template>
            <el-row :gutter="20">
              <el-col :xs="12" :sm="12" :md="12">
                <div class="stat-item">
                  <div class="stat-label">比赛场次</div>
                  <div class="stat-value">{{ store.totalGames }}</div>
                </div>
              </el-col>
              <el-col :xs="12" :sm="12" :md="12">
                <div class="stat-item">
                  <div class="stat-label">参与球员</div>
                  <div class="stat-value">{{ store.playerAnnualStats.length }}</div>
                </div>
              </el-col>
            </el-row>
          </el-card>
            <!-- 比赛胜负预测模块 -->
            <WinPredictionPanel />

          <!-- 球员统计表格 -->
          <el-card class="table-card" shadow="hover">
            <template #header>
              <div class="card-header">
                <span>球员年度统计</span>
                <el-button-group size="small" aria-label="统计视图">
                  <el-button :type="statsView === 'annual' ? 'primary' : undefined" :aria-pressed="statsView === 'annual'" @click="statsView = 'annual'">年度技术统计</el-button>
                  <el-button :type="statsView === 'career' ? 'primary' : undefined" :aria-pressed="statsView === 'career'" @click="statsView = 'career'">生涯影响排行</el-button>
                </el-button-group>
                <el-input
                  v-model="searchText"
                  placeholder="搜索球员姓名或号码"
                  style="width: 200px;"
                  clearable
                  :prefix-icon="SearchIcon"
                />
              </div>
            </template>

            <CareerImpactRankings
              v-if="statsView === 'career'" :rows="filteredCareerStats" :all-rows="store.careerOnOffRankings"
              :status="store.careerStatus" :loading="store.careerLoading" :complete="store.careerComplete"
              @open="showPlayerHistory" @retry="store.loadCareerData(true)"
            />
            <p v-else-if="store.careerStatus.error" class="career-warning">生涯数据未齐：{{ store.careerStatus.error }} <el-button link type="primary" @click="store.loadCareerData(true)">重试</el-button></p>
            <el-table
              v-if="statsView === 'annual'"
              :data="filteredStats"
              stripe
              border
              :default-sort="{ prop: 'avgPoints', order: 'descending' }"
              style="width: 100%"
            >
              <el-table-column prop="name" label="姓名" width="100" align="center" fixed>
                <template #default="{ row }">
                  <el-button 
                    type="primary" 
                    link 
                    @click="showPlayerHistory(row.name)"
                  >
                    {{ row.name }}
                  </el-button>
                </template>
              </el-table-column>
              
              <el-table-column prop="number" label="号码" width="80" align="center" />
              
              <el-table-column prop="gamesPlayed" label="参赛场次" width="100" align="center" sortable>
                <template #default="{ row }">
                  <el-tag type="info">{{ row.gamesPlayed }}</el-tag>
                </template>
              </el-table-column>
              
              <el-table-column prop="totalPoints" label="总得分" width="100" align="center" sortable>
                <template #default="{ row }">
                  <span class="highlight-points">{{ row.totalPoints }}</span>
                </template>
              </el-table-column>
              
              <el-table-column prop="avgPoints" label="场均得分" width="110" align="center" sortable>
                <template #default="{ row }">
                  <el-tag type="success">{{ row.avgPoints.toFixed(1) }}</el-tag>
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

              <el-table-column prop="powerRating" label="战力值" width="100" align="center" sortable>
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
            </el-table>
          </el-card>
        </div>

        <!-- 空状态 -->
        <el-empty 
          v-else 
          description="暂无数据"
          :image-size="200"
        >
          <el-button type="primary" @click="refreshData">加载数据</el-button>
        </el-empty>
      </el-main>
    </el-container>

    <!-- 球员历史数据对话框 -->
    <el-dialog
      v-model="showHistoryDialog"
      :title="`${selectedPlayerName} - ${selectedYear}年度比赛记录`"
      width="90%"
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
import { ratingPowerType as getPowerType, RATING_CONFIG } from '../utils/ratingModel.js';
import { gamesBehindDescription } from '../utils/annualStandings.js';
import { ref, computed, onMounted } from 'vue';
import WinPredictionPanel from '../components/WinPredictionPanel.vue';
import PlayerOnOffSummary from '../components/PlayerOnOffSummary.vue';
import CareerImpactCell from '../components/CareerImpactCell.vue';
import CareerImpactRankings from '../components/CareerImpactRankings.vue';
import { CAREER_IMPACT_DESCRIPTION } from '../utils/playerOnOff.js';
import { useRouter } from 'vue-router';
import { useAnnualStatsStore } from '../stores/annualStatsStore';
import { ElMessage, ElMessageBox } from 'element-plus';
import { Refresh, Delete, Loading, Search } from '@element-plus/icons-vue';

const router = useRouter();
const RefreshIcon = Refresh;
const DeleteIcon = Delete;
const SearchIcon = Search;

const store = useAnnualStatsStore();
const selectedYear = ref(new Date().getFullYear());
const searchText = ref('');
const statsView = ref('annual');
const filteredCareerStats = computed(() => {
  const search = searchText.value.toLowerCase();
  return store.careerOnOffRankings.filter(p => !search || p.name.toLowerCase().includes(search) || p.number.toLowerCase().includes(search));
});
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
    player.number.toLowerCase().includes(search)
  );
});

// 总得分
const totalPoints = computed(() => {
  return store.playerAnnualStats.reduce((sum, player) => sum + player.totalPoints, 0);
});

// 场均得分
const avgPointsPerGame = computed(() => {
  if (store.totalGames === 0) return '0.0';
  return (totalPoints.value / store.totalGames).toFixed(1);
});

// 获取正负值标签类型
const getPlusMinusType = (value) => {
  const num = parseFloat(value);
  if (num > 0) return 'success';
  if (num < 0) return 'danger';
  return 'info';
};


// 格式化秒数为分:秒
const formatSeconds = (seconds) => {
  const mins = Math.floor(seconds / 60);
  const secs = seconds % 60;
  return `${mins}:${secs.toString().padStart(2, '0')}`;
};

// 初始化
onMounted(async () => {
  await handleYearChange(selectedYear.value);
  store.loadCareerData();
});
</script>

<style scoped>
.annual-stats-page {
  height: 100vh;
  background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
}

.page-header {
  background: white;
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 0 20px;
  box-shadow: 0 2px 12px 0 rgba(0, 0, 0, 0.1);
}

.page-header h1 {
  margin: 0;
  font-size: 24px;
  color: #303133;
}

.header-actions {
  display: flex;
  align-items: center;
  gap: 10px;
}

.stats-main {
  padding: 20px;
  overflow-y: auto;
}

.loading-container {
  display: flex;
  flex-direction: column;
  justify-content: center;
  align-items: center;
  height: 400px;
  color: white;
  font-size: 18px;
}

.summary-card {
  margin-bottom: 20px;
}

.card-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  font-weight: bold;
  flex-wrap: wrap;
  gap: 10px;
}
.career-warning { color: #996b16; font-size: 12px; }

.stat-item {
  text-align: center;
  padding: 15px 0;
}

.stat-label {
  font-size: 14px;
  color: #909399;
  margin-bottom: 8px;
}

.stat-value {
  font-size: 28px;
  font-weight: bold;
  color: #409EFF;
}

.table-card {
  margin-bottom: 20px;
}

.highlight-points {
  font-weight: bold;
  color: #E6A23C;
  font-size: 16px;
}

.high-win-rate {
  font-weight: bold;
  color: #67C23A;
}

/* 响应式设计 */
@media (max-width: 768px) {
  .page-header {
    flex-direction: column;
    height: auto !important;
    padding: 15px;
    gap: 15px;
  }

  .page-header h1 {
    font-size: 20px;
  }

  .header-actions {
    width: 100%;
    justify-content: space-between;
  }

  .stat-value {
    font-size: 22px;
  }
}
</style>
