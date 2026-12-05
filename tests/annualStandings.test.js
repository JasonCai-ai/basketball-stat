import test from 'node:test';
import assert from 'node:assert/strict';
import { buildAnnualStandings } from '../src/utils/annualStandings.js';

const player = (name, wins, losses, draws = 0) => ({ name, wins, losses, gamesPlayed: wins + losses + draws });

test('胜率榜首按原始场次选取，GB 保留半场、零和负值，不修改输入或行顺序', () => {
  const players = [player('常客', 18, 8), player('榜首', 6, 2), player('半场', 5, 2), player('追赶', 4, 3), player('并列', 7, 3)];
  const before = structuredClone(players);
  const result = buildAnnualStandings(players);
  assert.equal(result.leader.name, '榜首');
  assert.deepEqual(result.players.map(p => [p.name, p.gamesBehind]), [
    ['常客', -3], ['榜首', 0], ['半场', 0.5], ['追赶', 1.5], ['并列', 0],
  ]);
  assert.deepEqual(players, before);
  assert.equal(buildAnnualStandings([...players].reverse()).leader.name, result.leader.name);
});

test('低于三场的全胜球员不作为榜首；同胜率先比净胜场，不比较舍入百分比', () => {
  const result = buildAnnualStandings([player('一场', 1, 0), player('小样本', 3, 1), player('大样本', 6, 2)]);
  assert.equal(result.leader.name, '大样本');
  assert.equal(result.players.find(p => p.name === '一场').gamesBehind, 1.5);
  assert.equal(buildAnnualStandings([player('舍入相近', 6666, 3334), player('准确更高', 2, 1)]).leader.name, '准确更高');
});

test('平局沿用年度表胜率分母，GB 只计胜负；无合格参照时显示空值', () => {
  const result = buildAnnualStandings([player('含平局', 2, 0, 2), player('胜率更高', 2, 1), player('全平局', 0, 0, 4)]);
  assert.equal(result.leader.name, '胜率更高');
  assert.equal(result.players[0].gamesBehind, -0.5);
  for (const players of [[], [player('新人', 1, 0)], [player('全平局', 0, 0, 3)]]) {
    const standings = buildAnnualStandings(players);
    assert.equal(standings.leader, null);
    assert.ok(standings.players.every(p => p.gamesBehind === null));
  }
});
