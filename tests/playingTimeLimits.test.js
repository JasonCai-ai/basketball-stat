import test from 'node:test';
import assert from 'node:assert/strict';
import { teamPlayingTimeRules, playingTimeState, advancePlayingTime, playingSeconds } from '../src/utils/playingTimeLimits.js';

const player = (team, n, seconds = 1, isPlaying = false) => ({ team, number: String(n), name: `${team}${n}`, totalTime: seconds, currentTime: 0, isPlaying });
const roster = (team, count) => Array.from({ length: count }, (_, n) => player(team, n));

test('各队独立计算实际出场人数，排除DNP，重复换人只计一人，移除者仍计入', () => {
  const players = [...roster('红队', 8), ...roster('黑队', 9), player('红队', 99, 0)];
  const details = [{ team: '红队', player: '红队0', number: '0', type: 'sub-in' }];
  let rules = teamPlayingTimeRules(players, details);
  assert.deepEqual(rules, { 红队: { count: 8, limitSeconds: 4500 }, 黑队: { count: 9, limitSeconds: 4200 } });
  details.push({ team: '红队', player: '已移除', number: '10', type: 'sub-out' });
  rules = teamPlayingTimeRules(players, details);
  assert.deepEqual(rules.红队, { count: 9, limitSeconds: 4200 });
  assert.equal(teamPlayingTimeRules([player('红队', 0, 0, true)]).红队.count, 1);
});

test('严格区分60分钟告警与70/75分钟退场，分段上场时间累加', () => {
  const p = player('红队', 0, 3599); p.currentTime = 1;
  assert.deepEqual(playingTimeState(p, 4200), { warning: false, reached: false });
  p.currentTime = 1.001;
  assert.deepEqual(playingTimeState(p, 4200), { warning: true, reached: false });
  for (const limit of [4200, 4500]) {
    p.totalTime = limit - 60; p.currentTime = 59.999;
    assert.equal(playingTimeState(p, limit).reached, false);
    p.currentTime = 60;
    assert.equal(playingTimeState(p, limit).reached, true);
  }
});

test('延迟结算跨过上限时准确截断，替补不计时，双方按自己的上限退场', () => {
  const red = player('红队', 0, 4498.5, true), black = player('黑队', 0, 4199.25, true);
  const bench = player('红队', 1, 100), continuing = player('黑队', 1, 300, true);
  const rules = { 红队: { limitSeconds: 4500 }, 黑队: { limitSeconds: 4200 } };
  const exits = advancePlayingTime([red, black, bench, continuing], 12, rules);
  assert.deepEqual(exits.map(e => [e.player.team, e.afterSeconds]), [['黑队', 0.75], ['红队', 1.5]]);
  assert.equal(playingSeconds(red), 4500); assert.equal(playingSeconds(black), 4200);
  assert.equal(red.isPlaying, false); assert.equal(black.currentTime, 0);
  assert.equal(playingSeconds(bench), 100); assert.equal(playingSeconds(continuing), 312);
  assert.deepEqual(advancePlayingTime([red, black], 50, rules), []);
});

test('第9人加入后即时降低本队上限，保留已累计时长，其他人数不猜测上限', () => {
  const players = roster('红队', 8); players[0].totalTime = 74 * 60; players[0].isPlaying = true;
  const ninth = player('红队', 9, 0, true); players.push(ninth);
  const rules = teamPlayingTimeRules(players);
  const exits = advancePlayingTime(players, 0, rules);
  assert.equal(exits.length, 1); assert.equal(exits[0].afterSeconds, 0);
  assert.equal(players[0].totalTime, 4440); assert.equal(players[0].isPlaying, false);
  assert.equal(ninth.isPlaying, true);
  assert.equal(teamPlayingTimeRules(roster('黑队', 7)).黑队.limitSeconds, null);
});

test('第10人及更多人上场仍按70分钟，不会解除已生效的时限', () => {
  for (const count of [9, 10, 11]) {
    const players = roster('黑队', count);
    players[0].totalTime = 4200; players[0].isPlaying = true;
    const rules = teamPlayingTimeRules(players);
    assert.equal(rules.黑队.limitSeconds, 4200);
    assert.equal(advancePlayingTime(players, 0, rules).length, 1);
    assert.equal(players[0].isPlaying, false);
  }
});
