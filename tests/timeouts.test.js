import test from 'node:test';
import assert from 'node:assert/strict';
import { summarizeTimeouts } from '../src/utils/timeouts.js';

test('各队各节独立计数，只纳入手动暂停，不把停表和恢复记录算成次数', () => {
  const events = [
    { timestamp: 1, period: 1, team: '', type: 'game-pause' },
    { timestamp: 2, period: 1, team: '红队', type: 'game-pause' },
    { timestamp: 3, period: 1, team: '红队', type: 'timeout' },
    { timestamp: 4, period: 1, team: '红队', type: 'timeout' },
    { timestamp: 5, period: 1, team: '黑队', type: 'timeout' },
    { timestamp: 6, period: 2, team: '红队', type: 'timeout' },
    { timestamp: 7, period: 4, team: '黑队', type: 'timeout' },
  ];
  const before = JSON.stringify(events);
  const rows = summarizeTimeouts(events);
  assert.deepEqual(rows[0], { team: '红队', periods: { 1: 2, 2: 1, 3: 0, 4: 0 }, total: 3 });
  assert.deepEqual(rows[1], { team: '黑队', periods: { 1: 1, 2: 0, 3: 0, 4: 1 }, total: 2 });
  assert.equal(JSON.stringify(events), before);
});

test('撤销保留审计记录，按时间重放，不跨队跨节，旧数据和无效记录不产生虚构次数', () => {
  const events = [
    { timestamp: 4, period: 1, team: '红队', type: 'timeout-cancel' },
    { timestamp: 1, period: 1, team: '红队', type: 'timeout' },
    { timestamp: 2, period: 1, team: '红队', type: 'timeout' },
    { timestamp: 3, period: 2, team: '红队', type: 'timeout' },
    { timestamp: 5, period: 1, team: '黑队', type: 'timeout-cancel' },
    { timestamp: 6, period: 5, team: '黑队', type: 'timeout' },
    { timestamp: 7, period: 1, team: '无队', type: 'timeout' }, null,
  ];
  const rows = summarizeTimeouts(events);
  assert.equal(rows[0].periods[1], 1); assert.equal(rows[0].periods[2], 1);
  assert.equal(rows[0].total, 2); assert.equal(rows[1].total, 0);
  assert.deepEqual(summarizeTimeouts([{ type: 'game-pause', period: 1, team: '' }]), summarizeTimeouts());
});
