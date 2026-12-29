import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { buildCourtsideModel, reportData } from '../src/utils/courtsideModel.js';

test('历史个人战报按球队、号码和姓名还原屹剑 12 月 28 日的全场数据', () => {
  const game = JSON.parse(readFileSync(new URL('../public/data/2026/basketball_stats_2026-12-28.json', import.meta.url)));
  const model = buildCourtsideModel(game);
  const i = model.roster[0].findIndex(([num, name]) => num === '33' && name === '屹剑');
  const card = reportData(model, 0, i, true);
  assert.deepEqual(card.score, [142, 126]);
  assert.equal(card.title, '得分第 3 名');
  assert.deepEqual(card.byPeriod, [8, 7, 6, 12]);
  assert.deepEqual(card.made, [2, 5, 7]);
  assert.deepEqual([card.s.pts, Math.floor(card.s.total), card.s.pm, card.s.pf], [33, 4454, 10, 5]);
  assert.equal(card.final, true);
  assert.equal(reportData(model, 0, i, false).final, false);
});
