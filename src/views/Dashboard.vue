<template>
  <CourtsideDesk v-if="ready" />
  <div v-else class="loading-desk" role="status">{{ status }}</div>
</template>

<script setup>
import { ref, onMounted, onBeforeUnmount, provide } from 'vue';
import { useDailyGameStore, useCompanyGameStore } from '../stores/gameStore';
import CourtsideDesk from '../components/CourtsideDesk.vue';

const props = defineProps({ company: Boolean });
const gameStore = props.company ? useCompanyGameStore() : useDailyGameStore();
const ready = ref(false);
const status = ref('数据库加载中…');
provide('activeGameStore', gameStore);
onMounted(async () => {
  document.body.classList.add('courtside-page');
  try {
    await gameStore.initDB();
    await gameStore.loadData();
    ready.value = true;
  } catch (error) {
    console.error('初始化失败:', error);
    status.value = '数据库加载失败，请刷新页面重试';
  }
});
onBeforeUnmount(() => { gameStore.pauseGame(); document.body.classList.remove('courtside-page'); });
</script>
<style scoped>
.loading-desk { padding: 48px 20px; text-align: center; color: #637083; }
</style>
