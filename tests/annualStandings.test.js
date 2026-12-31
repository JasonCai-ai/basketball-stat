import test from 'node:test';
import assert from 'node:assert/strict';
import { buildAnnualStandings, annualTableRows } from '../src/utils/annualStandings.js';

const player = (name, wins, losses, draws = 0) => ({ name, wins, losses, gamesPlayed: wins + losses + draws });

test('净胜场最多者作为参照，参赛数不同也无负值，保留半场和并列零值', () => {
  const players = [player('常客', 18, 8), player('高胜率', 6, 2), player('半场', 13, 4), player('追赶', 4, 3), player('并列', 19, 9)];
  const before = structuredClone(players);
  const result = buildAnnualStandings(players, 30);
  assert.equal(result.leader.name, '常客');
  assert.deepEqual(result.players.map(p => [p.name, p.gamesBehind]), [
    ['常客', 0], ['高胜率', 3], ['半场', 0.5], ['追赶', 4.5], ['并列', 0],
  ]);
  assert.deepEqual(players, before);
  assert.equal(buildAnnualStandings([...players].reverse(), 30).leader.name, result.leader.name);
});

test('30 场赛季低于三场不参与比较；同净胜场按精确胜率选参照', () => {
  const result = buildAnnualStandings([player('一场', 1, 0), player('小样本', 3, 1), player('大样本', 6, 2)], 30);
  assert.equal(result.leader.name, '大样本');
  assert.equal(result.players.find(p => p.name === '一场').gamesBehind, null);
  assert.equal(buildAnnualStandings([player('舍入相近', 10001, 9999), player('准确更高', 10000, 9998)], 20000).leader.name, '准确更高');
  const earlySeason = buildAnnualStandings([player('临时全胜', 2, 0), player('合格', 2, 1)], 30);
  assert.equal(earlySeason.leader.name, '合格');
  assert.deepEqual(earlySeason.players.map(p => p.gamesBehind), [null, 0]);
});

test('平局沿用年度表胜率分母，GB 只计胜负；无合格参照时显示空值', () => {
  const result = buildAnnualStandings([player('含平局', 2, 0, 2), player('胜率更高', 2, 1), player('全平局', 0, 0, 4)], 30);
  assert.equal(result.leader.name, '含平局');
  assert.deepEqual(result.players.map(p => p.gamesBehind), [0, 0.5, null]);
  for (const players of [[], [player('新人', 1, 0)], [player('全平局', 0, 0, 3)]]) {
    const standings = buildAnnualStandings(players, 30);
    assert.equal(standings.leader, null);
    assert.ok(standings.players.every(p => p.gamesBehind === null));
  }
});

test('45 场年度榜升降序均排除不足 5 场者，过滤保留全年名次', () => {
  const players = [player('甲', 4, 0), player('乙', 2, 3), player('丙', 3, 2), player('丁', 3, 2)];
  const result = buildAnnualStandings(players, 45);
  assert.equal(result.players[0].gamesBehind, null);
  assert.equal(result.leader.wins, 3);
  const sort = { prop: 'wins', order: 'descending' };
  const rows = annualTableRows(players, 45, sort);
  assert.deepEqual(rows.map(p => p.annualRank), [1, 1, 3, null]);
  assert.equal(annualTableRows(players, 45, sort, '乙')[0].annualRank, 3);
  assert.equal(annualTableRows(players, 45, sort, '甲')[0].qualified, false);
  assert.deepEqual(annualTableRows(players, 45, { ...sort, order: 'ascending' }).map(p => p.annualRank), [3, 1, 1, null]);
  assert.equal(buildAnnualStandings(players, 40).leader.name, '甲');
});

test('年度表按达标球员比较生涯净影响，缺失值不占位', () => {
  const players = [4, 5, 6, 7].map((gamesPlayed, i) => ({
    name: String(i), gamesPlayed, careerImpact: [0.6, 0.2, 0.1, null][i],
  }));
  const rows = annualTableRows(players, 45, { prop: 'careerImpact', order: 'ascending' });
  assert.deepEqual(rows.map(p => p.annualImpactRank), [2, 1, null, null]);
  assert.deepEqual(rows.map(p => p.annualRank), [2, 1, null, null]);
});
