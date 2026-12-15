import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'vite';
import { createPinia, setActivePinia } from 'pinia';

const server = await createServer({ server: { middlewareMode: true, watch: null, ws: false }, appType: 'custom' });
const { useDailyGameStore, useCompanyGameStore } = await server.ssrLoadModule('/src/stores/gameStore.js');
const { useToastStore } = await server.ssrLoadModule('/src/stores/toastStore.js');
after(() => server.close());
const roster = (team, count) => Array.from({ length: count }, (_, n) => ({ name: `${team}${n}`, number: String(n), team,
  totalTime: 1, currentTime: 0, isPlaying: false, score: 0, fouls: 0, plusMinus: 0 }));

test('真实store结算先于记分，自动下场只记一次、即时禁入，暂停和恢复不增加时间', async () => {
  setActivePinia(createPinia());
  useToastStore().warning = () => {};
  const store = useDailyGameStore();
  store.players = [...roster('红队', 8), ...roster('黑队', 9)];
  const red = store.players[0], black = store.players[8];
  red.totalTime = 4499.5; black.totalTime = 4199.5; red.isPlaying = black.isPlaying = true;
  const originalNow = Date.now; let now = 1800000000000; Date.now = () => now;
  try {
    await store.startGame();
    now += 12000;
    await store.updateScore(store.players[1], 2);
    assert.equal(red.totalTime, 4500); assert.equal(black.totalTime, 4200);
    assert.equal(red.isPlaying, false); assert.equal(black.isPlaying, false);
    assert.equal(red.plusMinus, 0); assert.equal(black.plusMinus, 0);
    const exits = store.gameDetails.filter(e => e.reason === 'playing-time-limit');
    assert.equal(exits.length, 2);
    assert.ok(exits.every(e => Math.abs(e.timestamp - (now - 11500)) <= 2));
    assert.equal(new Set(store.gameDetails.map(e => e.timestamp)).size, store.gameDetails.length);
    assert.equal(await store.togglePlayer(red), false);
    const tenth = { ...roster('黑队', 1)[0], name: '第10人', number: '99', totalTime: 0 };
    store.players.push(tenth);
    assert.equal(await store.togglePlayer(store.players.at(-1)), true);
    assert.equal(store.playingTimeRules.黑队.count, 10);
    assert.equal(store.playingTimeRules.黑队.limitSeconds, 4200);
    assert.equal(await store.togglePlayer(black), false);
    await store.pauseGame(); now += 600000; await store.startGame(); await store.pauseGame();
    assert.equal(red.totalTime, 4500);
    assert.equal(store.gameDetails.filter(e => e.reason === 'playing-time-limit').length, 2);
    assert.ok(store.snapshot().details.some(e => e.reason === 'playing-time-limit'));
  } finally { await store.pauseGame(); Date.now = originalNow; }
});

test('真实换人入口按本队第9人立即执行新上限，公司赛保持独立', async () => {
  setActivePinia(createPinia()); useToastStore().warning = () => {};
  const store = useDailyGameStore();
  store.players = [...roster('红队', 8), ...roster('黑队', 8), { ...roster('红队', 1)[0], name: '新球员', number: '99', totalTime: 0 }];
  const red = store.players[0]; red.totalTime = 4440; red.isPlaying = true;
  assert.equal(store.playingTimeRules.红队.limitSeconds, 4500);
  assert.equal(await store.togglePlayer(store.players.at(-1)), true);
  assert.equal(store.playingTimeRules.红队.limitSeconds, 4200);
  assert.equal(store.playingTimeRules.黑队.limitSeconds, 4500);
  assert.equal(red.isPlaying, false); assert.equal(red.totalTime, 4440);
  const company = useCompanyGameStore(); company.matchId = 'test';
  company.players = roster('红队', 9); company.players[0].isPlaying = true; company.players[0].totalTime = 5000;
  try {
    await company.startGame(); assert.equal(company.players[0].isPlaying, true);
    assert.deepEqual(company.getPlayingTimeState(company.players[0]), { warning: false, reached: false });
  } finally { await company.pauseGame(); }
});
