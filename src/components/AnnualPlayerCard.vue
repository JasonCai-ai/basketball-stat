<template>
  <el-dialog :model-value="true" title="年度个人卡片" width="min(94%, 450px)" top="3vh"
    @closed="$emit('close')" class="annual-poster">
    <PlayerPoster :label="year + ' · ' + player.name" :portrait-id="key" :filename="filename"
      :alt="year + ' 年 ' + player.name + ' 的年度统计，场均得分 ' + player.avgPoints + ' ' + ranking.titles.join(' ')"
      :paint="(canvas, photo) => paintAnnualPoster(canvas, player, year, photo, ranking)" />
  </el-dialog>
</template>

<script setup>
import { computed } from 'vue';
import { useAnnualStatsStore } from '../stores/annualStatsStore';
import { annualCardRanks } from '../utils/annualCardRanks.js';
import PlayerPoster from './PlayerPoster.vue';
import { paintAnnualPoster, portraitKey } from '../courtside/poster.js';

const { player, year } = defineProps({ player: Object, year: Number });
defineEmits(['close']);
const store = useAnnualStatsStore();
const ranking = computed(() => annualCardRanks(player, store.playerAnnualStats, store.totalGames));
const key = portraitKey(false, [player.preferredNumber, player.name]);
const filename = (year + '-' + player.name + '-年度个人卡片.png').replace(/[\\/:*?"<>|]/g, '_');
</script>
