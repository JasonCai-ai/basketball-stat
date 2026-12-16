<template>
  <section class="timeout-panel" aria-label="手动记录暂停">
    <div class="timeout-actions">
      <div v-for="team in ['红队', '黑队']" :key="team" class="team-actions">
        <el-button :type="team === '红队' ? 'danger' : 'primary'" :disabled="!canRecord || busy" @click="record(team)">{{ gameStore.teamLabel(team) }}记录暂停 +1</el-button>
        <el-button size="small" :aria-label="`撤销本节${gameStore.teamLabel(team)}暂停`" :disabled="!canRecord || busy || !count(team)" @click="record(team, true)">撤销本节一次</el-button>
      </div>
    </div>
    <p class="hint">记录到当前第 {{ gameStore.currentPeriod }} 节；只记录次数，不控制计时。需要停表时，请另点“暂停比赛”。</p>
    <TimeoutSummary :details="gameStore.gameDetails" :team-names="gameStore.teamNames" :current-period="gameStore.currentPeriod" />
  </section>
</template>
<script setup>
import { computed, ref } from 'vue';
import { useGameStore } from '../stores/gameStore';
import { useToastStore } from '../stores/toastStore';
import TimeoutSummary from './TimeoutSummary.vue';
const gameStore = useGameStore();
const toast = useToastStore();
const busy = ref(false);
const canRecord = computed(() => gameStore.hasGameStarted);
const count = team => gameStore.timeoutSummary.find(row => row.team === team).periods[gameStore.currentPeriod];
async function record(team, undo = false) {
  if (busy.value) return;
  const period = gameStore.currentPeriod;
  busy.value = true;
  try {
    if (await gameStore.recordTimeout(team, undo)) toast.success(`${gameStore.teamLabel(team)}第${period}节${undo ? '撤销一次暂停' : '暂停 +1'}`);
  } catch { toast.error('暂停记录保存失败，请检查后重试'); }
  finally { busy.value = false; }
}
</script>
<style scoped>
.timeout-panel { border: 1px solid #dcdfe6; background: #fff; border-radius: 6px; padding: 14px; margin: 15px 0; }
.timeout-actions, .team-actions { display: flex; align-items: center; flex-wrap: wrap; gap: 8px; }
.timeout-actions { gap: 12px 24px; }
.hint { font-size: 13px; color: #606266; line-height: 1.6; margin: 10px 0; }
.team-actions .el-button + .el-button { margin-left: 0; }
</style>
