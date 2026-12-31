import test from 'node:test';
import assert from 'node:assert/strict';
import { annualCardRanks } from '../src/utils/annualCardRanks.js';

const player = (gamesPlayed, points, fouls) => ({
  gamesPlayed, avgPoints: points, history: [{ points }], totalPoints: gamesPlayed * points,
  avgFouls: fouls, totalFouls: gamesPlayed * fouls, losses: fouls,
  wins: gamesPlayed - fouls, winRate: 100 * (1 - fouls / gamesPlayed), powerRating: points,
  avgPlusMinus: points, totalPlusMinus: gamesPlayed * points, avgPlayTime: 40,
});
test('出勤门槛向上取整，未达标者保留数据、不占名次，刚好 10% 可排名', () => {
  const pool = [player(4, 40, 0), player(5, 25, 1)];
  const short = annualCardRanks(pool[0], pool, 45);
  assert.equal(short.minimum, 5);
  assert.deepEqual(short.ranks, {});
  assert.equal(short.highScore, 40);
  const ok = annualCardRanks(pool[1], pool, 45);
  assert.equal(ok.count, 1);
  assert.equal(ok.ranks.avgPoints, 1);
  assert.equal(ok.ranks.highScore, 1);
  assert.equal(annualCardRanks(pool[0], pool, 40).ranks.avgPoints, 1);
});
test('同值并列跳号，犯规和负场少者在前', () => {
  const pool = [player(10, 20, 4), player(10, 20, 3), player(10, 15, 1)];
  const { ranks } = annualCardRanks(pool[2], pool, 45);
  assert.equal(ranks.avgPoints, 3);
  assert.equal(ranks.avgFouls, 1);
  assert.equal(ranks.totalFouls, 1);
  assert.equal(ranks.losses, 1);
  assert.equal(annualCardRanks(pool[1], pool, 45).ranks.avgPoints, 1);
});

test('年度称号按达标者排名生成，榜首并列共享，最多两个且不重复同类', () => {
  const pool = [player(4, 40, 0), player(40, 30, 4), player(35, 25, 3)];
  pool[2].avgPlusMinus = pool[1].avgPlusMinus;
  assert.deepEqual(annualCardRanks(pool[0], pool, 45).titles, []);
  assert.deepEqual(annualCardRanks(pool[1], pool, 45).titles, ['得分王', '正负值之王']);
  assert.deepEqual(annualCardRanks(pool[2], pool, 45).titles, ['正负值之王', '铁人']);
});

test('出场时间榜首获得铁人，非榜首可按赛季里程碑获得称号', () => {
  const pool = [player(44, 30, 1), player(40, 28, 3), player(36, 21, 4)];
  pool[1].avgPlayTime = 80;
  assert.deepEqual(annualCardRanks(pool[1], pool, 45).titles, ['铁人', '场均 20+']);
  assert.deepEqual(annualCardRanks(pool[2], pool, 45).titles, ['场均 20+', '净胜先锋']);
  pool[2].avgPlusMinus = 1;
  assert.deepEqual(annualCardRanks(pool[2], pool, 45).titles, ['场均 20+', '胜率 60%+']);
});
