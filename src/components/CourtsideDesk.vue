<template>
  <div ref="host" v-html="markup"></div>
  <el-dialog v-model="dataDialog" title="比赛数据管理" width="min(720px, 94%)" append-to-body><ExportPanel /></el-dialog>
  <el-dialog v-model="setupDialog" title="公司赛对阵与归档" width="min(900px, 94%)" append-to-body><CompanyMatchSetup /></el-dialog>
  <el-dialog v-model="careerDialog" :title="`${careerName} · 职业生涯`" width="min(900px, 96%)" append-to-body>
    <PlayerOnOffSummary :stats="annual.getCareerOnOff(careerName)" title="职业生涯 · 在场影响" :scope="`已收录普通比赛（${annual.careerStatus.years.join('、')} 年），已加载 ${annual.careerStatus.loaded} / ${annual.careerStatus.total} 场`" :loading="annual.careerLoading" :load-error="annual.careerStatus.error" @retry="annual.loadCareerData(true)" />
  </el-dialog>
</template>
<script setup>
import { ref, watch, onMounted, onBeforeUnmount } from 'vue';
import { useRouter } from 'vue-router';
import { useGameStore } from '../stores/gameStore';
import { useAnnualStatsStore } from '../stores/annualStatsStore';
import { mountCourtsideDesk } from '../courtside/runtime.js';
import markup from '../courtside/markup.html?raw';
import '../assets/courtside.css';
import ExportPanel from './ExportPanel.vue';
import CompanyMatchSetup from './CompanyMatchSetup.vue';
import PlayerOnOffSummary from './PlayerOnOffSummary.vue';
const store = useGameStore();
const annual = useAnnualStatsStore();
const router = useRouter();
const host = ref(null), dataDialog = ref(false), setupDialog = ref(false), careerDialog = ref(false), careerName = ref('');
let desk, pending;
onMounted(() => {
  desk = mountCourtsideDesk(host.value.querySelector('#courtside-dec'), store, {
    data: () => { dataDialog.value = true; },
    setup: () => { setupDialog.value = true; },
    career: name => { careerName.value = name; careerDialog.value = true; annual.loadCareerData(); },
    navigate: action => {
      if (action === 'logout') { localStorage.removeItem('isAuthenticated'); router.push('/login'); }
      else router.push(action === 'history' ? store.isCompany ? '/company/history' : '/match-history'
        : action === 'annual' ? '/annual-stats' : store.isCompany ? '/dashboard' : '/company');
    }
  });
});
watch(() => [store.players, store.gameDetails, store.gameDetails.length, store.currentPeriod, store.isGameRunning, store.isGameEnded,
  store.teamScores.红队, store.teamScores.黑队,
  JSON.stringify(store.teamNames), store.players.map(p => `${p.team}:${p.number}:${p.name}:${p.isPlaying}`).join('|')], () => {
  cancelAnimationFrame(pending); pending = requestAnimationFrame(() => desk?.refresh());
});
onBeforeUnmount(() => { cancelAnimationFrame(pending); desk?.dispose(); });
</script>
