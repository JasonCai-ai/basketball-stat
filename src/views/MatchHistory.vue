<template>
  <div class="court-shell history-page">
    <header class="bar">
      <CourtBrand />
      <nav class="court-nav">
        <router-link to="/company/history">公司赛</router-link>
        <button :disabled="store.loading" @click="refreshData"><el-icon><Refresh /></el-icon>刷新</button>
      </nav>
    </header>
    <main class="deck">
      <SeasonBoard v-model="selectedYear" title="历史比分" :years="availableYears" :loading="store.loading"
        :games="matchList.length" :players="store.playerAnnualStats.length" @update:model-value="handleYearChange" />
      <div v-if="store.loading" class="loading-container" role="status">
        <el-icon class="is-loading"><Loading /></el-icon> 正在加载 {{ selectedYear }} 年数据…
      </div>
      <el-tabs v-else v-model="activeTab" class="history-tabs panel" @tab-change="syncTab">
        <el-tab-pane label="比分记录" name="matches">
          <div v-if="matchList.length" class="match-grid">
            <button v-for="match in matchList" :key="match.date" class="game-tile" @click="showMatchDetail(match)">
              <div class="game-date">{{ formatDate(match.date) }}<span>{{ match.playerCount }} 人出场</span></div>
              <MatchScore :home-score="match.redScore" :away-score="match.blackScore" />
              <div class="game-foot">
                <span>{{ match.winner ? match.winner + '胜 ' + Math.abs(match.redScore - match.blackScore) + ' 分' : '平局' }}</span>
                <span>比赛详情 <el-icon><ArrowRight /></el-icon></span>
              </div>
            </button>
          </div>
          <el-empty v-else description="暂无比赛记录" :image-size="120">
            <el-button type="primary" @click="refreshData">加载数据</el-button>
          </el-empty>
        </el-tab-pane>
        <el-tab-pane label="球员年度统计" name="players">
          <PlayerAnnualStats v-if="store.playerAnnualStats.length" />
          <el-empty v-else description="暂无球员统计" />
        </el-tab-pane>
        <el-tab-pane label="最佳阵容" name="best">
          <BestLineup v-if="activeTab === 'best'" :year="selectedYear" />
        </el-tab-pane>
        <el-tab-pane label="组合胜率榜" name="combinations" lazy>
          <CombinationWinRateRankings :is-mobile="isMobile" />
        </el-tab-pane>
      </el-tabs>
    </main>

    <el-dialog v-model="showDetailDialog" :title="detailTitle" width="min(96%, 1180px)" top="3vh"
      class="match-dialog" destroy-on-close :close-on-click-modal="false">
      <div v-if="selectedMatch" class="detail-content">
        <MatchScore detail :home-score="selectedMatch.redScore" :away-score="selectedMatch.blackScore" />

        <!-- 比赛合照 -->
        <div v-if="matchPhotos.length" class="match-photos">
          <h3 class="team-title photo-title">比赛合照</h3>
          <div class="photo-grid">
            <el-image
              v-for="(url, i) in matchPhotos"
              :key="url"
              :src="url"
              :preview-src-list="matchPhotos"
              :initial-index="i"
              fit="cover"
              class="photo-thumb"
              preview-teleported
              hide-on-click-modal
              loading="lazy"
            >
              <template #error>
                <div class="photo-error">图片加载失败</div>
              </template>
            </el-image>
          </div>
        </div>

        <!-- 红队球员数据 -->
        <MatchTeamStats
          title="红队球员数据"
          title-class="red-title"
          :players="redPlayers"
          show-number show-exact-time
          :match="selectedMatch"
          :impact-by-name="matchOnOff.byName"
        />

        <!-- 黑队球员数据 -->
        <MatchTeamStats
          title="黑队球员数据"
          title-class="black-title"
          :players="blackPlayers"
          show-number show-exact-time
          :match="selectedMatch"
          :impact-by-name="matchOnOff.byName"
        />
        <ScoreDifferenceChart :game-data="selectedMatch.data" title="比分走势" />
        <TimeoutSummary :details="selectedMatch.data.details" :team-names="selectedMatch.data.game?.[0]?.teamNames" hide-unrecorded />
      </div>

      <template #footer>
        <el-button @click="showDetailDialog = false">关闭</el-button>
      </template>
    </el-dialog>
  </div>
</template>

<script setup>
import BestLineup from '../components/BestLineup.vue';
import { ref, computed, onMounted, onUnmounted } from 'vue';
import { useRouter, useRoute } from 'vue-router';
import { useAnnualStatsStore } from '../stores/annualStatsStore';
import { ElMessage } from 'element-plus';
import { Refresh, Loading, ArrowRight } from '@element-plus/icons-vue';
import { evaluatePerformances, buildKey } from '../utils/performance';
import CourtBrand from '../components/CourtBrand.vue';
import MatchScore from '../components/MatchScore.vue';
import SeasonBoard from '../components/SeasonBoard.vue';
import MatchTeamStats from '../components/MatchTeamStats.vue';
import PlayerAnnualStats from '../components/PlayerAnnualStats.vue';
import ScoreDifferenceChart from '../components/ScoreDifferenceChart.vue';
import { analyzePlayerOnOff } from '../utils/playerOnOff.js';
import CombinationWinRateRankings from '../components/CombinationWinRateRankings.vue';
import TimeoutSummary from '../components/TimeoutSummary.vue';

const router = useRouter();


// 支持直接打开组合榜；切换标签不重新加载整页。
const route = useRoute();
const activeTab = ref(['matches', 'players', 'best', 'combinations'].includes(route.query.tab) ? route.query.tab : 'matches');

// 移动端判断（用于切换详情里的表格 / 卡片布局）
const isMobile = ref(false);
let mediaQuery = null;
const handleMediaChange = (e) => { isMobile.value = e.matches; };

const store = useAnnualStatsStore();
const selectedYear = ref(new Date().getFullYear());
const showDetailDialog = ref(false);
const selectedMatch = ref(null);
const matchOnOff = computed(() => analyzePlayerOnOff(selectedMatch.value?.data));

// 可选年份（从2024到当前年份）
const availableYears = computed(() => {
  const currentYear = new Date().getFullYear();
  const years = [];
  for (let year = 2024; year <= currentYear; year++) {
    years.push(year);
  }
  return years.reverse();
});

// 比赛列表（按日期倒序，最新在前）
const matchList = computed(() => {
  return [...store.gamesData]
    .map((game) => {
      const gameInfo = game.data?.game?.[0] || {};
      const teamScores = gameInfo.teamScores || {};
      const players = gameInfo.players || [];
      const redScore = teamScores['红队'] || 0;
      const blackScore = teamScores['黑队'] || 0;
      const winner = redScore > blackScore ? '红队' : (blackScore > redScore ? '黑队' : null);
      const playerCount = players.filter(
        (p) => (p.totalTime || 0) + (p.currentTime || 0) > 0
      ).length;
      return { date: game.date, redScore, blackScore, winner, playerCount, players, data: game.data };
    })
    .sort((a, b) => b.date.localeCompare(a.date));
});

// 详情对话框标题
const detailTitle = computed(() => {
  if (!selectedMatch.value) return '';
  return `${formatDate(selectedMatch.value.date)} 比赛详情`;
});

// 全场上场球员（含队伍、整理后的数据），作为表现评估的统一样本
const playedPlayers = computed(() => {
  if (!selectedMatch.value) return [];
  return selectedMatch.value.players
    .map((p) => {
      const playTime = (p.totalTime || 0) + (p.currentTime || 0);
      return {
        name: p.name,
        number: p.number,
        team: p.team,
        score: p.score || 0,
        plusMinus: p.plusMinus || 0,
        playMinutes: Math.round(playTime / 60),
        fouls: p.fouls || 0,
        playTime,
      };
    })
    .filter((p) => p.playTime > 0);
});

// 基于全场分布计算每名球员的"当场表现"评语
const performanceMap = computed(() =>
  evaluatePerformances(playedPlayers.value, store.playerRapmRatings)
);

// 将某队的球员数据整理为表格数据（按号码升序），并附上当场表现评语
const buildPlayers = (team) => {
  return playedPlayers.value
    .filter((p) => p.team === team)
    .map((p) => ({ ...p, performance: performanceMap.value.get(buildKey(p)) }))
    .sort((a, b) => (parseInt(a.number, 10) || 0) - (parseInt(b.number, 10) || 0));
};

const redPlayers = computed(() => buildPlayers('红队'));
const blackPlayers = computed(() => buildPlayers('黑队'));

// 当前比赛的合照 URL 列表
const matchPhotos = computed(() => {
  if (!selectedMatch.value) return [];
  return store.getGamePhotos(selectedMatch.value.date);
});

function syncTab(tab) {
  router.replace({query: {...route.query, tab}});
}

// 切换年份
const handleYearChange = async (year) => {
  try {
    await store.loadYearData(year);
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

// 显示比赛详情
const showMatchDetail = (match) => {
  selectedMatch.value = match;
  showDetailDialog.value = true;
};

// 格式化日期：2025-06-17 -> 2025年6月17日 周二
const weekdays = ['周日', '周一', '周二', '周三', '周四', '周五', '周六'];
const formatDate = (dateStr) => {
  const [y, m, d] = dateStr.split('-').map(Number);
  const date = new Date(y, m - 1, d);
  return `${y}年${m}月${d}日 ${weekdays[date.getDay()]}`;
};

// 初始化
onMounted(async () => {
  // 监听视口宽度，切换详情里的表格 / 卡片布局
  mediaQuery = window.matchMedia('(max-width: 768px)');
  isMobile.value = mediaQuery.matches;
  mediaQuery.addEventListener('change', handleMediaChange);

  // 若已有数据则直接复用，避免重复加载
  if (!store.gamesData.length || selectedYear.value !== store.currentYear) {
    await handleYearChange(selectedYear.value);
  }
});

onUnmounted(() => {
  if (mediaQuery) {
    mediaQuery.removeEventListener('change', handleMediaChange);
  }
});
</script>

<style scoped>
.loading-container { text-align:center; padding:36px; color:var(--quiet); }
.photo-grid { display:grid; gap:10px; grid-template-columns:repeat(auto-fit,minmax(min(220px,100%),1fr)); }
.photo-thumb { height:clamp(140px,25vw,270px); border-radius:10px; cursor:zoom-in; }
.photo-error { padding:16px; color:var(--quiet); }
.photo-title { font-size:16px; margin:16px 0 10px; }
</style>
