<template>
  <div class="controls">
    <el-button-group>
      <el-button type="success" @click="startGame" :disabled="gameStore.isGameRunning" icon="VideoPlay">
        开始比赛
      </el-button>
      <el-button type="warning" @click="pauseGame" :disabled="!gameStore.isGameRunning" icon="VideoPause">
        暂停比赛
      </el-button>
    </el-button-group>
    
    <el-button-group class="period-controls">
      <el-button @click="prevPeriod" :disabled="gameStore.currentPeriod <= 1" icon="ArrowLeft">
        上一节
      </el-button>
      <el-button @click="nextPeriod" :disabled="gameStore.currentPeriod >= 4" icon="ArrowRight">
        下一节
      </el-button>
    </el-button-group>
    
    <el-button type="danger" @click="clearData" icon="Delete">
      {{ gameStore.isCompany ? '清除当前比赛' : '清除所有数据' }}
    </el-button>
    
    <el-tag :type="gameStore.isGameRunning ? 'success' : 'info'" effect="dark" class="status-tag">
      {{ gameStore.gameStatus }}
    </el-tag>
    <el-tag type="primary" effect="plain" class="period-tag">
      当前节次：{{ gameStore.currentPeriod }}
    </el-tag>
  </div>
  <div v-if="!gameStore.isCompany" class="time-rules" aria-label="上场时限规则">
    <el-tag v-for="team in ['红队', '黑队']" :key="team" type="info" effect="plain">
      {{ team }}本场已出场 {{ gameStore.playingTimeRules[team].count }} 人 ·
      {{ gameStore.playingTimeRules[team].limitSeconds ? `上场须小于 ${gameStore.playingTimeRules[team].limitSeconds / 60} 分钟` : '当前人数未设退场上限' }}
    </el-tag>
    <p class="clock-hint">各队独立按本场实际出场人数计算，未出场替补不计；8 人须小于 75 分钟，9 人及以上须小于 70 分钟。累计超过 60 分钟标红，达到上限自动下场并禁止再次上场；暂停不计时。</p>
    <el-alert v-if="gameStore.timeLimitReachedPlayers.length" type="error" :closable="false" show-icon
      :title="`已达上场时限，禁止上场：${gameStore.timeLimitReachedPlayers.map(p => `${p.team} ${p.name}`).join('、')}。请及时安排替补。`" />
  </div>
  <p v-if="gameStore.isCompany" class="clock-hint">上场时间按开始／暂停计时；休息时请暂停。切节会自动暂停，下一节开始时再点“开始比赛”。</p>
  <TimeoutPanel />
</template>

<script setup>
import { useGameStore } from '../stores/gameStore';
import TimeoutPanel from './TimeoutPanel.vue';
import { VideoPlay, VideoPause, ArrowLeft, ArrowRight, Delete } from '@element-plus/icons-vue';

const gameStore = useGameStore();

const startGame = () => gameStore.startGame();
const pauseGame = () => gameStore.pauseGame();
const prevPeriod = () => gameStore.prevPeriod();
const nextPeriod = () => gameStore.nextPeriod();
const clearData = () => gameStore.clearData();
</script>

<style scoped>
.controls {
  display: flex;
  align-items: center;
  margin-bottom: 15px;
  flex-wrap: wrap;
  gap: 10px;
}
.clock-hint { color: #606266; font-size: 13px; line-height: 1.6; margin: 0 0 15px; }
.time-rules { display: flex; flex-wrap: wrap; gap: 8px; margin-bottom: 15px; }
.time-rules .clock-hint { width: 100%; margin: 0; }

.period-controls {
  margin: 0 10px;
}

.status-tag, .period-tag {
  margin-left: 10px;
}
</style>
