import test from 'node:test';
import assert from 'node:assert/strict';
import { buildAnnualStandings } from '../src/utils/annualStandings.js';

const player = (name, wins, losses, draws = 0) => ({ name, wins, losses, gamesPlayed: wins + losses + draws });

test('净胜场最多者作为参照，参赛数不同也无负值，保留半场和并列零值', () => {
  const players = [player('常客', 18, 8), player('高胜率', 6, 2), player('半场', 13, 4), player('追赶', 4, 3), player('并列', 19, 9)];
  const before = structuredClone(players);
  const result = buildAnnualStandings(players);
  assert.equal(result.leader.name, '常客');
  assert.deepEqual(result.players.map(p => [p.name, p.gamesBehind]), [
    ['常客', 0], ['高胜率', 3], ['半场', 0.5], ['追赶', 4.5], ['并列', 0],
  ]);
  assert.deepEqual(players, before);
  assert.equal(buildAnnualStandings([...players].reverse()).leader.name, result.leader.name);
});

test('低于三场不参与比较；同净胜场按精确胜率选参照', () => {
  const result = buildAnnualStandings([player('一场', 1, 0), player('小样本', 3, 1), player('大样本', 6, 2)]);
  assert.equal(result.leader.name, '大样本');
  assert.equal(result.players.find(p => p.name === '一场').gamesBehind, null);
  assert.equal(buildAnnualStandings([player('舍入相近', 10001, 9999), player('准确更高', 10000, 9998)]).leader.name, '准确更高');
  const earlySeason = buildAnnualStandings([player('临时全胜', 2, 0), player('合格', 2, 1)]);
  assert.equal(earlySeason.leader.name, '合格');
  assert.deepEqual(earlySeason.players.map(p => p.gamesBehind), [null, 0]);
});

test('平局沿用年度表胜率分母，GB 只计胜负；无合格参照时显示空值', () => {
  const result = buildAnnualStandings([player('含平局', 2, 0, 2), player('胜率更高', 2, 1), player('全平局', 0, 0, 4)]);
  assert.equal(result.leader.name, '含平局');
  assert.deepEqual(result.players.map(p => p.gamesBehind), [0, 0.5, null]);
  for (const players of [[], [player('新人', 1, 0)], [player('全平局', 0, 0, 3)]]) {
    const standings = buildAnnualStandings(players);
    assert.equal(standings.leader, null);
    assert.ok(standings.players.every(p => p.gamesBehind === null));
  }
});
