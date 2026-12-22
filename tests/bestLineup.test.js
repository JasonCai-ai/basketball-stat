import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { summarizeRatingHistory } from '../src/utils/ratingModel.js';
import { bestLineup, criteria } from '../src/utils/bestLineup.js';

test('2026 年截至 12 月 21 日，最佳阵容按全年表现分位置选出', () => {
  const read = file => JSON.parse(readFileSync(new URL('../public/data/2026/' + file, import.meta.url)));
  const games = Object.entries(read('basketball_files_config.json'))
    .filter(([date]) => date <= '2026-12-21').map(([date, file]) => ({ date, data: read(file) }));
  const { players } = summarizeRatingHistory(games);
  const { teams, minimum, eligible } = bestLineup(2026, players, games);
  assert.equal(criteria.reduce((s, c) => s + c.weight, 0), 100);
  assert.equal(minimum, 22);
  assert.equal(eligible, 18);
  assert.deepEqual(teams.map(t => t.map(row => row.player.name)), [
    ['诗胜', '祝程', '爱文', '庆敏', '屹剑'],
    ['鹏东', '🐶哥', '楚放', '志滨', '伟国'],
    ['晓涛', '洪鹏', '龙腾', '张铖', '桂亮'],
  ]);
  for (const team of teams) {
    assert.deepEqual(team.map(row => row.position), ['后卫', '后卫', '锋线', '锋线', '锋线']);
  }
  assert.deepEqual(teams[0].map(row => row.score.toFixed(2)), ['70.45','69.18','61.00','60.87','54.45']);
});

test('出场刚好一半达标，位置不足留空，缺失影响数据和零方差不扣分', () => {
  const games = [{ data: { game: [] } }, { data: { game: [] } }];
  const players = [{ name:'诗胜', gamesPlayed:1, totalPoints:2, wins:1, totalPlusMinus:0, pointsPerMin:1 }];
  const { teams } = bestLineup(2026, players, games);
  assert.deepEqual(teams.map(t => t.length), [1,0,0]);
  assert.equal(teams[0][0].score, 50);
  assert.equal(bestLineup(2026, players, [...games, games[0]]).eligible, 0);
  assert.equal(bestLineup(2025, players, games), null);
});
