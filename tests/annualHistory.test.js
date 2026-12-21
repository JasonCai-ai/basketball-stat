import test from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'vite';
import { createPinia, setActivePinia } from 'pinia';

test('个人逐场记录默认最近在前，不改变赛季数据和战力模型的时间顺序', async () => {
  const server = await createServer({ server: { middlewareMode: true, watch: null, ws: false }, appType: 'custom' });
  try {
    const { useAnnualStatsStore } = await server.ssrLoadModule('/src/stores/annualStatsStore.js');
    setActivePinia(createPinia());
    const store = useAnnualStatsStore();
    const dates = ['2026-01-05', '2026-12-21', '2026-12-14'];
    store.gamesData = dates.map(date => ({ date, data: { game: [{
      players: [{ name: '甲', number:'01', team:'红队', score:3, totalTime:60 }],
      teamScores: { 红队:3, 黑队:0 }
    }] } }));
    assert.deepEqual(store.getPlayerHistory('甲').map(row => row.date), [...dates].sort().reverse());
    assert.deepEqual(store.gamesData.map(g => g.date), dates);
    assert.deepEqual(store.playerAnnualStats[0].history.map(g => g.date), [...dates].sort());
  } finally { await server.close(); }
});
