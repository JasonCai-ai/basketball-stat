<template>
  <section class="combination-rankings" aria-label="组合同队胜率榜">
    <div class="controls">
      <el-button-group size="small" aria-label="组合人数">
        <el-button v-for="n in [2, 3, 4]" :key="n" :type="size === n ? 'primary' : undefined" :aria-pressed="size === n" @click="size = n">{{ n }}人组</el-button>
      </el-button-group>
      <el-button-group size="small" aria-label="组合统计范围">
        <el-button :type="scope === 'year' ? 'primary' : undefined" :aria-pressed="scope === 'year'" @click="scope = 'year'">{{ store.currentYear }}年</el-button>
        <el-button :type="scope === 'career' ? 'primary' : undefined" :aria-pressed="scope === 'career'" @click="scope = 'career'; store.loadCareerData()">全部历史</el-button>
      </el-button-group>
      <label class="minimum">至少同队
        <el-select v-model="minGames" aria-label="最低同队场次" size="small" style="width: 95px">
          <el-option v-for="n in [1, 3, 5, 10]" :key="n" :label="`${n}场`" :value="n" />
        </el-select>
      </label>
      <el-input v-model="search" clearable size="small" placeholder="搜索组合，如：庆敏 爱文" aria-label="搜索组合球员" class="search" />
    </div>
    <p class="description">按同队且每人均实际出场的整场胜负统计。默认至少 3 场；同胜率并列，优先显示场次多的组合，其次看场均分差。</p>
    <p class="summary">{{ scope === 'year' ? `${store.currentYear}年` : `已收录 ${store.careerStatus.years.join('、')} 年` }} · {{ result.gameCount }} 场有效比赛 · 符合最低场次 {{ ranked.length }} 组 · 搜索匹配 {{ filtered.length }} 组<span v-if="result.skippedGames"> · {{ result.skippedGames }} 场记录不可用</span></p>
    <p v-if="scope === 'career' && store.careerStatus.error" class="warning">{{ store.careerStatus.error }}，当前为已加载记录的临时结果。<el-button link type="primary" @click="store.loadCareerData(true)">重试</el-button></p>
    <el-table :data="pageRows" v-loading="loading" stripe border size="small" style="width: 100%" :empty-text="loading ? '正在加载比赛…' : '没有符合条件的组合，可减少最低场次或调整搜索条件'">
      <el-table-column label="名次" :width="isMobile ? 46 : 65" align="center" fixed><template #default="{ row }">{{ incomplete ? '—' : row.rank }}</template></el-table-column>
      <el-table-column label="组合" :min-width="isMobile ? 148 : 240">
        <template #default="{ row }"><el-button link type="primary" class="combo-name" @click="selectedKey = row.key; showMatches = true">{{ row.members.join(' ＋ ') }}</el-button></template>
      </el-table-column>
      <el-table-column label="胜率" width="75" align="center"><template #default="{ row }"><strong :class="{ undefeated: row.wins === row.games }">{{ row.winRate.toFixed(1) }}%</strong></template></el-table-column>
      <el-table-column prop="games" label="同队场次" width="95" align="center" />
      <el-table-column label="战绩" width="120" align="center"><template #default="{ row }">{{ row.wins }}胜{{ row.losses }}负<span v-if="row.draws">{{ row.draws }}平</span></template></el-table-column>
      <el-table-column label="场均分差" width="110" align="center"><template #default="{ row }">{{ signed(row.avgMargin) }}</template></el-table-column>
      <el-table-column prop="lastDate" label="最近同队" width="120" align="center" />
    </el-table>
    <div class="pagination"><el-pagination v-model:current-page="page" :page-size="PAGE_SIZE" :total="filtered.length" layout="prev, pager, next" :pager-count="5" small /></div>
    <p class="description">支持多个姓名，用空格、＋或逗号分隔；搜索保留原名次。点击组合查看每场胜负。只有 1–2 场的结果可将最低场次改为 1 场查看；平局计入场次，不计胜负。</p>

    <el-dialog v-model="showMatches" :title="`${selected?.members.join(' ＋ ') || ''} · 同队记录`" :width="isMobile ? '96%' : '80%'" append-to-body>
      <template v-if="selected">
        <p>{{ selected.games }} 场 · {{ selected.wins }}胜{{ selected.losses }}负<span v-if="selected.draws">{{ selected.draws }}平</span> · 胜率 {{ selected.winRate.toFixed(1) }}% · 场均分差 {{ signed(selected.avgMargin) }}</p>
        <el-table :data="selected.matches" stripe border size="small">
          <el-table-column label="比赛日期" width="125" align="center"><template #default="{ row }"><span :title="row.date !== row.sourceDate ? `网站索引日期：${row.sourceDate}` : ''">{{ row.date }}</span></template></el-table-column>
          <el-table-column prop="team" label="同队队伍" width="95" align="center" />
          <el-table-column label="本队∶对手" min-width="110" align="center"><template #default="{ row }">{{ row.pointsFor }}∶{{ row.pointsAgainst }}</template></el-table-column>
          <el-table-column label="结果" width="80" align="center"><template #default="{ row }"><el-tag :type="row.result === '胜' ? 'success' : row.result === '负' ? 'danger' : 'info'">{{ row.result }}</el-tag></template></el-table-column>
        </el-table>
        <p class="description">日期按比赛开赛时间（北京时间）展示；网站旧索引日期不同时，悬停日期可查看。</p>
      </template>
    </el-dialog>
  </section>
</template>

<script setup>
import { ref, computed, watch } from 'vue';
import { useAnnualStatsStore } from '../stores/annualStatsStore';
import { buildTeammateCombinations, rankTeammateCombinations } from '../utils/teammateCombinations.js';
defineProps({ isMobile: Boolean });
const store = useAnnualStatsStore();
const size = ref(2);
const scope = ref('year');
const minGames = ref(3);
const search = ref('');
const page = ref(1);
const PAGE_SIZE = 20;
const selectedKey = ref('');
const showMatches = ref(false);
const games = computed(() => scope.value === 'year' ? store.gamesData : store.careerGameHistory);
const loading = computed(() => store.loading || (scope.value === 'career' && store.careerLoading));
const incomplete = computed(() => scope.value === 'career' && !store.careerComplete);
const result = computed(() => buildTeammateCombinations(games.value, size.value));
const ranked = computed(() => rankTeammateCombinations(result.value.combinations, minGames.value));
const filtered = computed(() => {
  const terms = search.value.toLowerCase().trim().split(/[\s+＋,，、]+/).filter(Boolean);
  return ranked.value.filter(row => terms.every(term => row.members.some(name => name.toLowerCase().includes(term))));
});
const pageRows = computed(() => filtered.value.slice((page.value - 1) * PAGE_SIZE, page.value * PAGE_SIZE));
const selected = computed(() => result.value.combinations.find(row => row.key === selectedKey.value));
watch([size, scope, minGames, search, () => store.currentYear], () => { page.value = 1; showMatches.value = false; });
watch(filtered, rows => { page.value = Math.min(page.value, Math.max(1, Math.ceil(rows.length / PAGE_SIZE))); });
const signed = value => {
  const n = Number(value.toFixed(1));
  return `${n > 0 ? '+' : ''}${n.toFixed(1)}`;
};
</script>

<style scoped>
.combination-rankings { padding: 14px; background: #fff; border: 1px solid #dcdfe6; border-radius: 8px; color: #303133; }
.controls { display: flex; align-items: center; gap: 12px; flex-wrap: wrap; }
.minimum { display: flex; align-items: center; gap: 6px; font-size: 13px; white-space: nowrap; }
.search { width: 235px; }
.description, .summary, .warning { margin: 10px 0; font-size: 12px; line-height: 1.7; color: #606266; }
.warning { color: #996b16; }
.combo-name { height: auto; white-space: normal; line-height: 1.7; text-align: left; }
.combo-name :deep(span) { white-space: normal; }
.undefeated { color: #529b2e; }
.pagination { display: flex; justify-content: center; margin-top: 14px; overflow-x: auto; }
</style>
