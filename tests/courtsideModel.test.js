import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { buildCourtsideModel, correctedGameTotals } from '../src/utils/courtsideModel.js';
import { analyzePlayerOnOff } from '../src/utils/playerOnOff.js';

test('新界面回放全部普通比赛，比分、分节加总、有效时长和在场得失分保持一致，原始数据不变', () => {
  let count = 0;
  for (const year of [2025, 2026]) {
    const base = new URL(`../public/data/${year}/`, import.meta.url);
    const config = JSON.parse(fs.readFileSync(new URL('basketball_files_config.json', base)));
    for (const filename of Object.values(config)) {
      const data = JSON.parse(fs.readFileSync(new URL(filename, base)));
      const before = JSON.stringify(data), game = data.game[0];
      const view = buildCourtsideModel(data), analysis = analyzePlayerOnOff(data);
      assert.deepEqual(view.score, [game.teamScores.红队, game.teamScores.黑队], filename);
      for (const t of [0, 1]) assert.equal(view.quarters.reduce((n, q) => n + q[t].pts, 0), view.score[t], filename);
      assert.ok(Math.abs(view.duration - analysis.durationSeconds) < 1e-6, filename);
      for (const t of [0, 1]) for (const [i, p] of view.players[t].entries()) {
        const scores = view.points.filter(({ event }) => event?.type === 'score' && event.t === t && event.i === i);
        assert.equal(view.stats[t][i].pts, scores.reduce((sum, point) => sum + point.event.n, 0), `${filename} ${p.name} 全场得分`);
        assert.equal(view.stats[t][i].periodPts, scores.filter(point => point.q === view.q).reduce((sum, point) => sum + point.event.n, 0), `${filename} ${p.name} 本节得分`);
        const stats = analysis.byName.get(p.name);
        if (stats.available) {
          assert.equal(view.stats[t][i].forPts, stats.onFor, `${filename} ${p.name}`);
          assert.equal(view.stats[t][i].againstPts, stats.onAgainst, `${filename} ${p.name}`);
        }
      }
      assert.equal(JSON.stringify(data), before);
      const replayed = correctedGameTotals(data);
      for (const [i, p] of game.players.entries()) for (const field of ['score', 'fouls', 'plusMinus']) assert.equal(replayed.players[i][field], p[field], `${filename} ${p.name} ${field}`);
      count++;
    }
  }
  assert.ok(count >= 46);
});

test('更正原始得分按当时阵容重算正负值，不归到后来换上的队友', () => {
  const players = ['甲', '乙', '丙'].map((name, i) => ({ name, number: String(i), team: i === 2 ? '黑队' : '红队', score: 0, fouls: 0, plusMinus: 0, isPlaying: i !== 0 }));
  const e = (timestamp, type, i, value = null) => ({ timestamp, period: 1, type, team: players[i].team, number: players[i].number, player: players[i].name, value });
  const data = { game: [{ players, teamScores: { 红队: 4, 黑队: 0 }, gameStartTime: 1000 }], details: [
    e(1000, 'sub-in', 0), e(1001, 'sub-in', 2), e(2000, 'score', 0, 2), e(3000, 'sub-out', 0), e(3001, 'sub-in', 1), e(4000, 'score', 1, 2),
    { timestamp: 5000, type: 'event-correction', team: '红队', period: 1, value: -1, correctionOf: 2000 }
  ] };
  const result = correctedGameTotals(data);
  assert.deepEqual(result.players.map(p => p.plusMinus), [2, 2, -4]);
  assert.deepEqual(result.players.map(p => p.score), [2, 2, 0]);
  assert.equal(result.teamScores.红队, 4);
});
