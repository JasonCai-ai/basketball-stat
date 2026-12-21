import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'vite';
import { createPinia, setActivePinia } from 'pinia';

const server = await createServer({ server: { middlewareMode: true, watch: null, ws: false }, appType: 'custom' });
const { useDailyGameStore, useCompanyGameStore } = await server.ssrLoadModule('/src/stores/gameStore.js');
const { useToastStore } = await server.ssrLoadModule('/src/stores/toastStore.js');
const { buildCourtsideModel } = await server.ssrLoadModule('/src/utils/courtsideModel.js');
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

test('手动暂停与开停表完全独立，切节保留计数，撤销与原始JSON回放一致', async () => {
  setActivePinia(createPinia()); useToastStore().warning = () => {};
  const store = useDailyGameStore();
  store.players = [{ ...roster('红队', 1)[0], totalTime: 0, isPlaying: true }];
  assert.equal(await store.recordTimeout('红队'), false);
  assert.equal(store.hasGameStarted, false);
  const originalNow = Date.now; let now = 1800000000000; Date.now = () => now;
  try {
    await store.startGame();
    assert.equal(store.hasGameStarted, true);
    now += 1000;
    assert.equal(await store.recordTimeout('红队'), true);
    assert.equal(store.isGameRunning, true);
    await store.recordTimeout('红队'); await store.recordTimeout('黑队');
    now += 1000;
    await store.pauseGame();
    assert.equal(store.players[0].currentTime, 2);
    assert.equal(store.timeoutSummary[0].periods[1], 2);
    assert.equal(store.timeoutSummary[1].periods[1], 1);
    now += 5000;
    await store.recordTimeout('红队');
    assert.equal(store.isGameRunning, false);
    assert.equal(store.players[0].currentTime, 2);
    assert.equal(store.timeoutSummary[0].periods[1], 3);
    await store.nextPeriod();
    assert.equal(await store.recordTimeout('红队', true), false);
    await store.recordTimeout('红队');
    await store.recordTimeout('红队', true);
    assert.equal(store.timeoutSummary[0].periods[1], 3);
    assert.equal(store.timeoutSummary[0].periods[2], 0);
    await store.prevPeriod();
    await store.recordTimeout('红队', true);
    assert.equal(store.timeoutSummary[0].periods[1], 2);
    assert.equal(store.getDetailsByPeriod(1, 'timeout').length, 5);
    const snapshot = JSON.parse(JSON.stringify(store.snapshot()));
    const expected = JSON.stringify(store.timeoutSummary);
    setActivePinia(createPinia());
    const restored = useDailyGameStore(); restored.gameDetails = snapshot.details;
    assert.equal(JSON.stringify(restored.timeoutSummary), expected);
    const company = useCompanyGameStore(); company.matchId = 'test';
    try { await company.startGame(); await company.recordTimeout('黑队');
      assert.equal(company.timeoutSummary[1].periods[1], 1);
      assert.equal(store.timeoutSummary[1].periods[1], 1);
    } finally { await company.pauseGame(); }
  } finally { await store.pauseGame(); Date.now = originalNow; }
});

test('新记分台切节保留走表状态，各节时钟独立，返回前一节只累计新开表时间', async () => {
  setActivePinia(createPinia()); useToastStore().warning = () => {};
  const store = useDailyGameStore();
  store.players = [...roster('红队', 1), ...roster('黑队', 1)].map(p => ({ ...p, totalTime: 0, isPlaying: true }));
  const originalNow = Date.now; let now = 1800000000000; Date.now = () => now;
  try {
    await store.startGame(); now += 1000;
    await store.updateScore(store.players[0], 3);
    assert.equal(await store.selectPeriod(2), true);
    assert.equal(store.isGameRunning, true);
    now += 1000; await store.updateScore(store.players[1], 2); await store.pauseGame();
    await store.selectPeriod(1); assert.equal(store.isGameRunning, false);
    await store.startGame(); now += 1000; await store.pauseGame();
    const model = buildCourtsideModel(store.snapshot());
    // Events sharing a wall-clock millisecond get unique timestamps (up to a few ms apart).
    assert.ok(Math.abs(model.times[0] - 2) < 0.005);
    assert.deepEqual(model.times.slice(1), [1, 0, 0]);
    assert.equal(model.quarters[0][0].pts, 3); assert.equal(model.quarters[1][1].pts, 2);
    assert.equal(model.stats[0][0].total, 3);
    await store.finishGame(); assert.equal(store.isGameEnded, true);
    assert.equal(await store.selectPeriod(2), false);
    await store.reopenGame(); assert.equal(store.isGameRunning, false); assert.equal(store.isGameEnded, false);
  } finally { await store.pauseGame(); Date.now = originalNow; }
});

test('原事件更正重算得分、犯规和正负值，暂停可定向撤销，结束或跨节不可改', async () => {
  setActivePinia(createPinia()); useToastStore().warning = () => {};
  const store = useDailyGameStore();
  store.players = [...roster('红队', 2), ...roster('黑队', 1)].map(p => ({ ...p, totalTime: 0 }));
  const originalNow = Date.now; let now = 1800000000000; Date.now = () => now;
  try {
    await store.togglePlayer(store.players[0]); await store.togglePlayer(store.players[2]);
    await store.startGame(); now += 1000; await store.updateScore(store.players[0], 3);
    const original = store.gameDetails.find(e => e.type === 'score');
    now += 1000; await store.togglePlayer(store.players[0]); await store.togglePlayer(store.players[1]);
    now += 1000; await store.updateScore(store.players[1], 2); await store.addFoul(store.players[1]);
    const foul = store.gameDetails.find(e => e.type === 'foul');
    await store.recordTimeout('红队'); await store.recordTimeout('红队');
    const timeouts = store.gameDetails.filter(e => e.type === 'timeout');
    assert.equal(await store.correctCourtEvent(original.timestamp, 1), true);
    assert.equal(store.teamScores.红队, 4);
    assert.deepEqual(store.players.map(p => p.plusMinus), [2, 2, -4]);
    assert.equal(await store.correctCourtEvent(foul.timestamp, 1), true);
    assert.equal(store.players[1].fouls, 0); assert.equal(store.teamFouls.红队[1], 0);
    assert.equal(await store.correctCourtEvent(timeouts[0].timestamp), true);
    assert.equal(await store.correctCourtEvent(timeouts[0].timestamp), false);
    const model = buildCourtsideModel(store.snapshot());
    assert.deepEqual(model.points.filter(p => p.event?.type === 'timeout').map(p => p.event.index), [timeouts[1].timestamp]);
    await store.selectPeriod(2); assert.equal(await store.correctCourtEvent(original.timestamp), false);
    await store.selectPeriod(1); await store.finishGame(); assert.equal(await store.correctCourtEvent(original.timestamp), false);
    assert.ok(store.snapshot().details.some(e => e.type === 'event-correction' && e.previousValue === 3));
  } finally { await store.pauseGame(); Date.now = originalNow; }
});

test('新界面名单校验先于写入，保留已有出场数据，只增补未出场替补', async () => {
  setActivePinia(createPinia()); const store = useDailyGameStore();
  await store.applyCourtRoster([[['1', '甲']], [['2', '乙']]], true);
  assert.equal(store.players.filter(p => p.isPlaying).length, 2);
  await store.applyCourtRoster([[['1', '甲'], ['3', '丙']], [['2', '乙']]]);
  assert.equal(store.players.find(p => p.name === '丙').isPlaying, false);
  const before = JSON.stringify(store.players);
  await assert.rejects(store.applyCourtRoster([[['1', '甲'], ['1', '丁']], [['2', '乙']]]), /重复/);
  await assert.rejects(store.applyCourtRoster([[['3', '丙']], [['2', '乙']]]), /已出场/);
  assert.equal(JSON.stringify(store.players), before);
});

test('连续上场跨节、暂停停计、换下归零，累计犯规和总时长保留', async () => {
  setActivePinia(createPinia());
  const store = useDailyGameStore();
  store.players = [{ ...roster('红队', 1)[0], totalTime: 0, isPlaying: true }];
  const original = Date.now;
  let now = 1800000000000;
  Date.now = () => now;
  const check = (total, stint, periodPf) => {
    const p = buildCourtsideModel(store.snapshot()).stats[0][0];
    assert.deepEqual([p.total, p.stint, p.pf, p.periodPf], [total, stint, 1, periodPf]);
  };
  try {
    await store.startGame();
    now += 30000;
    await store.addFoul(store.players[0]);
    check(30, 30, 1);
    await store.selectPeriod(2);
    now += 10000;
    await store.pauseGame();
    now += 50000;
    check(40, 40, 0);
    await store.togglePlayer(store.players[0]);
    check(40, 0, 0);
    await store.togglePlayer(store.players[0]);
    await store.startGame();
    now += 7000;
    check(47, 7, 0);
  } finally { await store.pauseGame(); Date.now = original; }
});
